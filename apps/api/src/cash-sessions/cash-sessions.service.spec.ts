import { BadRequestException, ConflictException } from '@nestjs/common';
import { CashSessionsService } from './cash-sessions.service';

const session = {
  id: 's1',
  outlet_id: 'o1',
  wallet_id: 'w1',
  opening_cash: 200000,
};

const make = () => {
  const db = {
    outlets: {
      findFirst: jest.fn().mockResolvedValue({ cash_session_required: true }),
    },
    outlet_payment_wallets: {
      findFirst: jest.fn().mockResolvedValue({ wallet_id: 'w1' }),
    },
    wallets: { findFirst: jest.fn().mockResolvedValue({ id: 'w1' }) },
    cash_sessions: {
      findFirst: jest.fn().mockResolvedValue(session),
      create: jest.fn().mockResolvedValue(session),
      count: jest.fn().mockResolvedValue(0),
      update: jest.fn(),
    },
    cash_session_audit_logs: { create: jest.fn() },
    wallet_entries: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn().mockResolvedValue([]),
    },
    $queryRaw: jest.fn().mockResolvedValue([{ id: 's1' }]),
    $transaction: jest.fn(),
  };
  db.$transaction.mockImplementation((cb) => cb(db));
  const wallets = {
    balance: jest.fn().mockResolvedValue(0),
    recordEntry: jest.fn(),
  };
  const service = new CashSessionsService(db as never, wallets as never);
  jest.spyOn(service, 'findOne').mockResolvedValue({} as never);
  return { db, wallets, service };
};

const entry = (direction: string, category: string, amount: number) => ({
  direction,
  category,
  amount,
});

describe('CashSessionsService', () => {
  it('books the first count of a drawer as its starting balance', async () => {
    const { service, wallets } = make();
    await service.open('o1', 200000, 'm1', 'u1');
    expect(wallets.recordEntry.mock.calls[0][1]).toMatchObject({
      category: 'saldo_awal',
      direction: 'in',
      amount: 200000,
      linkSession: false,
    });
  });

  it('books a later opening gap as a drawer difference', async () => {
    const { service, db, wallets } = make();
    db.cash_sessions.count.mockResolvedValue(1);
    wallets.balance.mockResolvedValue(95000);
    await service.open('o1', 90000, 'm1', 'u1');
    expect(wallets.recordEntry.mock.calls[0][1]).toMatchObject({
      category: 'selisih_kas',
      direction: 'out',
      amount: 5000,
    });
  });

  it('writes no entry when the count matches the ledger', async () => {
    const { service, wallets } = make();
    wallets.balance.mockResolvedValue(95000);
    await service.open('o1', 95000, 'm1', 'u1');
    expect(wallets.recordEntry).not.toHaveBeenCalled();
  });

  it('refuses a second open session on the drawer', async () => {
    const { service, db } = make();
    db.cash_sessions.create.mockRejectedValue({ code: 'P2002' });
    await expect(service.open('o1', 0, 'm1', 'u1')).rejects.toThrow(
      ConflictException,
    );
  });

  it('refuses to open when the outlet has drawer sessions off', async () => {
    const { service, db } = make();
    db.outlets.findFirst.mockResolvedValue({ cash_session_required: false });
    await expect(service.open('o1', 0, 'm1', 'u1')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('computes expected cash from the ledger and books the difference', async () => {
    const { service, db, wallets } = make();
    db.wallet_entries.findMany.mockResolvedValue([
      entry('in', 'penjualan', 50000),
      entry('out', 'belanja_stok', 20000),
      entry('out', 'refund', 30000),
    ]);
    await service.close('s1', 'm1', 'u1', 195000);
    expect(db.cash_sessions.update.mock.calls[0][0].data).toMatchObject({
      expected_cash: 200000,
      cash_difference: -5000,
      open_wallet_id: null,
    });
    expect(wallets.recordEntry.mock.calls[0][1]).toMatchObject({
      category: 'selisih_kas',
      direction: 'out',
      amount: 5000,
    });
  });

  it('records no difference when the system closes without a count', async () => {
    const { service, db, wallets } = make();
    await service.close('s1', 'm1', null, null);
    expect(db.cash_sessions.update.mock.calls[0][0].data).toMatchObject({
      closed_by_system: true,
      cash_difference: null,
    });
    expect(wallets.recordEntry).not.toHaveBeenCalled();
  });

  it('refuses to close a closed session', async () => {
    const { service, db } = make();
    db.$queryRaw.mockResolvedValue([]);
    await expect(service.close('s1', 'm1', 'u1', 0)).rejects.toThrow(
      'already closed',
    );
  });
});
