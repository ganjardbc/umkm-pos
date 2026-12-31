import { ConflictException, NotFoundException } from '@nestjs/common';
import { WalletsService, RecordEntryInput } from './wallets.service';
import { createDefaultWallets } from './default-wallets';

const drawer = {
  id: 'w1',
  merchant_id: 'm1',
  outlet_id: 'o1',
  type: 'cash',
  is_active: true,
};

const makeTx = () => ({
  wallets: {
    findFirst: jest.fn(({ where }) =>
      Promise.resolve(where.merchant_id === 'm1' ? drawer : null),
    ),
    create: jest.fn(({ data }) => Promise.resolve({ id: data.type, ...data })),
  },
  outlets: { count: jest.fn() },
  outlet_payment_wallets: { createMany: jest.fn() },
  wallet_entries: {
    findFirst: jest.fn().mockResolvedValue(null),
    create: jest.fn(({ data }) => Promise.resolve(data)),
  },
  $queryRaw: jest.fn().mockResolvedValue([{ id: 'session-1' }]),
});

const input: RecordEntryInput = {
  merchantId: 'm1',
  walletId: 'w1',
  direction: 'out',
  amount: 20000,
  category: 'operasional',
};

describe('WalletsService.recordEntry', () => {
  const service = new WalletsService({} as never);
  let tx: ReturnType<typeof makeTx>;
  const record = (over: Partial<RecordEntryInput> = {}) =>
    service.recordEntry(tx as never, { ...input, ...over });

  beforeEach(() => (tx = makeTx()));

  it('links the entry to the open session of the drawer', async () => {
    await expect(record()).resolves.toMatchObject({
      cash_session_id: 'session-1',
      outlet_id: 'o1',
      amount: 20000,
    });
  });

  it('leaves count results outside the session', async () => {
    await expect(
      record({ category: 'selisih_kas', linkSession: false }),
    ).resolves.toMatchObject({ cash_session_id: null });
    expect(tx.$queryRaw).not.toHaveBeenCalled();
  });

  it("rejects another merchant's wallet", async () => {
    await expect(record({ merchantId: 'm2' })).rejects.toThrow(
      NotFoundException,
    );
    expect(tx.wallet_entries.create).not.toHaveBeenCalled();
  });

  it('rejects a drawer of another outlet', async () => {
    await expect(record({ outletId: 'o2' })).rejects.toThrow('another outlet');
  });

  it('writes nothing for a zero amount', async () => {
    await expect(record({ amount: 0 })).resolves.toBeNull();
    expect(tx.wallet_entries.create).not.toHaveBeenCalled();
  });

  it('rejects a negative amount and a wrong direction', async () => {
    await expect(record({ amount: -1 })).rejects.toThrow('positive');
    await expect(record({ direction: 'in' })).rejects.toThrow('cannot move');
  });

  it('returns the first entry when a client_ref is sent again', async () => {
    const first = {
      wallet_id: 'w1',
      direction: 'out',
      category: 'operasional',
      amount: '20000.00',
    };
    tx.wallet_entries.findFirst.mockResolvedValue(first);
    await expect(record({ clientRef: 'r1' })).resolves.toBe(first);
    await expect(record({ clientRef: 'r1', amount: 5 })).rejects.toThrow(
      ConflictException,
    );
    expect(tx.wallet_entries.create).not.toHaveBeenCalled();
  });

  it('turns a lost race on the unique index into a conflict', async () => {
    tx.wallet_entries.create.mockRejectedValue({ code: 'P2002' });
    await expect(record()).rejects.toThrow(ConflictException);
  });
});

describe('createDefaultWallets', () => {
  it('maps cash to the drawer and the rest to the account', async () => {
    const tx = makeTx();
    await createDefaultWallets(tx as never, {
      merchantId: 'm1',
      outletId: 'o1',
    });
    const { data } = tx.outlet_payment_wallets.createMany.mock.calls[0][0];
    expect(
      data.map((d: { payment_method: string; wallet_id: string }) => [
        d.payment_method,
        d.wallet_id,
      ]),
    ).toEqual([
      ['cash', 'cash'],
      ['qris', 'bank'],
      ['e-wallet', 'bank'],
      ['debit', 'bank'],
    ]);
  });
});

describe('WalletsService.recordCashEntry', () => {
  let tx: any;
  let service: WalletsService;
  let written: any[];
  const wallets: Record<string, any> = {
    w1: drawer,
    bank: { ...drawer, id: 'bank', outlet_id: null, type: 'bank' },
  };

  beforeEach(() => {
    written = [];
    const findWallet = jest.fn(async ({ where }) => wallets[where.id] ?? null);
    tx = {
      ...makeTx(),
      wallets: { findFirst: findWallet },
      outlets: {
        count: jest.fn().mockResolvedValue(1),
        findFirst: jest
          .fn()
          .mockResolvedValue({ cash_out_daily_limit: 100000 }),
      },
      cash_session_audit_logs: { create: jest.fn() },
    };
    tx.wallet_entries.aggregate = jest
      .fn()
      .mockResolvedValue({ _sum: { amount: '80000' } });
    tx.wallet_entries.groupBy = jest.fn().mockResolvedValue([
      { direction: 'in', _sum: { amount: '95000' } },
      { direction: 'out', _sum: { amount: '75000' } },
    ]);
    tx.wallet_entries.create = jest.fn(async ({ data }) => {
      written.push(data);
      return { id: `e${written.length}`, ...data };
    });
    service = new WalletsService({
      wallets: { findFirst: findWallet },
      $transaction: (cb: any) => cb(tx),
    } as never);
  });

  const record = (over: object = {}) =>
    service.recordCashEntry('w1', 'm1', 'u1', {
      direction: 'out',
      category: 'operasional',
      amount: 20000,
      ...over,
    });

  it('records a cash-out and audits it on the open session', async () => {
    const result = await record();
    expect(result).toMatchObject({ cash_session_id: 'session-1' });
    expect(result).not.toHaveProperty('balance');
    expect(tx.cash_session_audit_logs.create).toHaveBeenCalled();
  });

  it('writes both sides of a transfer under one transfer id', async () => {
    await record({ category: 'pindah_dana', to_wallet_id: 'bank' });
    expect(written.map((w) => [w.wallet_id, w.direction])).toEqual([
      ['w1', 'out'],
      ['bank', 'in'],
    ]);
    expect(written[0].transfer_id).toBeTruthy();
    expect(written[1].transfer_id).toBe(written[0].transfer_id);
  });

  it('fails the whole transfer when the destination is unknown', async () => {
    await expect(
      record({ category: 'pindah_dana', to_wallet_id: 'nope' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('enforces the daily limit, without counting refunds or counts', async () => {
    await expect(record({ amount: 20001 })).rejects.toThrow(
      'Terpakai Rp80.000, batas Rp100.000',
    );
    expect(written).toHaveLength(0);
    expect(tx.wallet_entries.aggregate.mock.calls[0][0].where.category).toEqual(
      {
        notIn: ['refund', 'selisih_kas', 'saldo_awal', 'penyesuaian_saldo'],
      },
    );
  });

  it('refuses to take out more than the drawer holds, without telling how much that is', async () => {
    tx.outlets.findFirst.mockResolvedValue({ cash_out_daily_limit: null });
    await expect(record({ amount: 20001 })).rejects.toThrow(
      /^Uang di laci tidak cukup[^0-9]*$/,
    );
    await expect(
      record({
        amount: 20001,
        category: 'pindah_dana',
        to_wallet_id: 'bank',
      }),
    ).rejects.toThrow('tidak cukup');
    expect(written).toHaveLength(0);
    await record({ amount: 20000 });
    await record({ direction: 'in', category: 'modal_masuk', amount: 90000 });
    expect(written).toHaveLength(2);
  });

  it('lets a repeated client_ref through after the limit is used up', async () => {
    tx.wallet_entries.findFirst.mockResolvedValue({
      wallet_id: 'w1',
      direction: 'out',
      category: 'pindah_dana',
      amount: '50000.00',
    });
    await record({
      category: 'pindah_dana',
      to_wallet_id: 'bank',
      amount: 50000,
      client_ref: 'r1',
    });
    expect(written).toHaveLength(0);
    expect(tx.cash_session_audit_logs.create).not.toHaveBeenCalled();
  });

  it('rejects a wrong direction, a missing destination and a non-drawer', async () => {
    await expect(record({ direction: 'in' })).rejects.toThrow('cannot move');
    await expect(record({ category: 'pindah_dana' })).rejects.toThrow(
      'to_wallet_id',
    );
    await expect(
      record({ category: 'pindah_dana', to_wallet_id: 'w1' }),
    ).rejects.toThrow('same wallet');
    await expect(
      service.recordCashEntry('bank', 'm1', 'u1', {
        direction: 'out',
        category: 'operasional',
        amount: 1,
      }),
    ).rejects.toThrow('cash drawer');
  });
});
