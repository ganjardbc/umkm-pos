import { WalletsService } from './wallets.service';

const bank = {
  id: 'b1',
  merchant_id: 'm1',
  outlet_id: 'o1',
  type: 'bank',
  is_active: true,
};
const drawer = { ...bank, id: 'd1', type: 'cash' };

const setup = ({
  balance = 0,
  counted = 0,
  session = null as string | null,
} = {}) => {
  const wallets: Record<string, typeof bank> = { b1: bank, d1: drawer };
  const created: any[] = [];
  const tx = {
    wallets: {
      findFirst: jest.fn(({ where }) => Promise.resolve(wallets[where.id])),
    },
    wallet_entries: {
      findFirst: jest.fn().mockResolvedValue(null),
      count: jest.fn().mockResolvedValue(counted),
      groupBy: jest
        .fn()
        .mockResolvedValue([{ direction: 'in', _sum: { amount: balance } }]),
      create: jest.fn(({ data }) => {
        created.push(data);
        return Promise.resolve({ id: 'e1', occurred_at: new Date(), ...data });
      }),
    },
    cash_sessions: { count: jest.fn().mockResolvedValue(0) },
    cash_session_audit_logs: { create: jest.fn() },
    $queryRaw: jest.fn().mockResolvedValue(session ? [{ id: session }] : []),
  };
  const prisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { outlet_id: 'o1', roles: { name: 'owner', role_permissions: [] } },
        ]),
    },
    wallets: tx.wallets,
    $transaction: jest.fn((cb) => cb(tx)),
  };
  return { created, service: new WalletsService(prisma as never) };
};

const adjust = (service: WalletsService, walletId: string, actual: number) =>
  service.adjustBalance(walletId, 'm1', 'u1', { actual_balance: actual });

const move = (service: WalletsService, walletId: string, dto: object) =>
  service.createMovement(walletId, 'm1', 'u1', {
    direction: 'out',
    category: 'listrik_air',
    amount: 1000,
    ...dto,
  } as never);

describe('WalletsService movements', () => {
  it('records the first count as saldo_awal and later ones as adjustments', async () => {
    const first = setup({ balance: 100 });
    await adjust(first.service, 'b1', 1000);
    expect(first.created[0]).toMatchObject({
      category: 'saldo_awal',
      direction: 'in',
      amount: 900,
    });

    const later = setup({ balance: 1000, counted: 1 });
    await adjust(later.service, 'b1', 995);
    expect(later.created[0]).toMatchObject({
      category: 'penyesuaian_saldo',
      direction: 'out',
      amount: 5,
    });
  });

  it('records nothing when the count matches, and refuses an open drawer', async () => {
    const same = setup({ balance: 500 });
    await expect(adjust(same.service, 'b1', 500)).resolves.toMatchObject({
      entry: null,
    });
    expect(same.created).toHaveLength(0);
    await expect(
      adjust(setup({ session: 's1' }).service, 'd1', 10),
    ).rejects.toThrow('Laci');
  });

  it('writes both sides of a transfer and audits the open drawer', async () => {
    const { service, created } = setup({ session: 's1' });
    await move(service, 'd1', { category: 'pindah_dana', to_wallet_id: 'b1' });
    expect(
      created.map((e) => [e.wallet_id, e.direction, e.cash_session_id]),
    ).toEqual([
      ['d1', 'out', 's1'],
      ['b1', 'in', null],
    ]);
    expect(created[0].transfer_id).toBe(created[1].transfer_id);
  });

  it('allows a negative balance and says so', async () => {
    await expect(
      move(setup({ balance: -105 }).service, 'b1', {}),
    ).resolves.toMatchObject({
      negative: true,
    });
  });

  it('rejects wrong direction, a backdated drawer and a future date', async () => {
    const { service } = setup();
    await expect(move(service, 'b1', { direction: 'in' })).rejects.toThrow(
      'cannot move money',
    );
    const past = { occurred_at: '2020-01-01T00:00:00Z' };
    await expect(move(service, 'd1', past)).rejects.toThrow('backdated');
    await expect(
      move(service, 'b1', { occurred_at: '2999-01-01T00:00:00Z' }),
    ).rejects.toThrow('future');
  });
});
