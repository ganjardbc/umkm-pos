import { WalletsService } from './wallets.service';

const role = (name: string, outlet_id: string, codes: string[]) => ({
  outlet_id,
  roles: {
    name,
    role_permissions: codes.map((code) => ({ permissions: { code } })),
  },
});

const setup = (roles: unknown[], walletOutlet: string | null = 'o1') => {
  const prisma = {
    user_roles: { findMany: jest.fn().mockResolvedValue(roles) },
    wallets: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: 'w1', outlets: { name: 'A' } }]),
      findFirst: jest.fn().mockResolvedValue({ outlet_id: walletOutlet }),
    },
    wallet_entries: {
      groupBy: jest.fn().mockResolvedValue([
        { wallet_id: 'w1', direction: 'in', _sum: { amount: '100.10' } },
        { wallet_id: 'w1', direction: 'out', _sum: { amount: '150.20' } },
      ]),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
  };
  return { prisma, service: new WalletsService(prisma as never) };
};

const manager = [role('manager', 'o1', ['wallet.read'])];
const owner = [role('owner', 'o1', [])];
const whereOf = (fn: jest.Mock) => fn.mock.calls[0][0].where;

describe('WalletsService reads', () => {
  it('sums a balance that may be negative', async () => {
    const { service } = setup(owner);
    await expect(service.findBalances('m1', 'u1')).resolves.toMatchObject([
      { id: 'w1', outlet_name: 'A', balance: -50.1 },
    ]);
  });

  it('gives merchant-level wallets to an owner only', async () => {
    const a = setup(owner);
    await a.service.findBalances('m1', 'u1', 'o1');
    expect(whereOf(a.prisma.wallets.findMany).OR).toContainEqual({
      outlet_id: null,
    });
    const b = setup(manager);
    await b.service.findBalances('m1', 'u1', 'o1');
    expect(whereOf(b.prisma.wallets.findMany).OR).toEqual([
      { outlet_id: 'o1' },
    ]);
    const c = setup(manager);
    await c.service.findBalances('m1', 'u1');
    expect(whereOf(c.prisma.wallets.findMany).outlet_id).toEqual({
      in: ['o1'],
    });
  });

  it('keeps a manager out of other outlets and merchant wallets', async () => {
    await expect(
      setup(manager).service.findBalances('m1', 'u1', 'o2'),
    ).rejects.toThrow('access');
    for (const outlet of ['o2', null]) {
      const { service } = setup(manager, outlet);
      await expect(
        service.findEntries('w1', 'm1', 'u1', {} as never),
      ).rejects.toThrow('access');
    }
  });

  it('ignores a role that lacks wallet.read', async () => {
    const { service } = setup([role('cashier', 'o1', ['cash_session.read'])]);
    await expect(
      service.findEntries('w1', 'm1', 'u1', {} as never),
    ).rejects.toThrow('access');
  });
});
