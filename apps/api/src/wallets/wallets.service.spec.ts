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
