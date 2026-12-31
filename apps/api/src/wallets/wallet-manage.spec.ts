import { WalletManageService } from './wallet-manage.service';

const bank = {
  id: 'w1',
  merchant_id: 'm1',
  outlet_id: 'o1',
  type: 'bank',
  is_active: true,
};

const setup = ({
  scope = 'all' as 'all' | string[],
  wallet = bank as typeof bank | Record<string, unknown>,
  entries = 0,
  mapped = 0,
  drawers = 0,
  balance = 0,
} = {}) => {
  const tx = {
    wallets: {
      findFirst: jest.fn().mockResolvedValue(wallet),
      findMany: jest.fn().mockResolvedValue([wallet]),
      count: jest.fn().mockResolvedValue(drawers),
      create: jest.fn(({ data }) => Promise.resolve(data)),
      update: jest.fn(({ data }) => Promise.resolve(data)),
    },
    wallet_entries: { count: jest.fn().mockResolvedValue(entries) },
    cash_sessions: { count: jest.fn().mockResolvedValue(0) },
    outlet_payment_wallets: {
      count: jest.fn().mockResolvedValue(mapped),
      upsert: jest.fn(),
    },
    $queryRaw: jest.fn(),
  };
  const prisma = {
    outlets: { findFirst: jest.fn().mockResolvedValue({ id: 'o1' }) },
    wallets: tx.wallets,
    $transaction: jest.fn((cb) => cb(tx)),
  };
  const wallets = {
    outletsWith: jest.fn().mockResolvedValue(scope),
    getScopedWallet: jest.fn().mockResolvedValue(wallet),
    lockWallets: jest.fn().mockResolvedValue([]),
    balance: jest.fn().mockResolvedValue(balance),
  };
  const service = new WalletManageService(prisma as never, wallets as never);
  return { tx, service };
};

const update = (service: WalletManageService, dto: object) =>
  service.update('w1', 'm1', 'u1', dto);

describe('WalletManageService', () => {
  it('lets only an owner add a shared wallet, never a shared drawer', async () => {
    const manager = setup({ scope: ['o1'] }).service;
    await expect(
      manager.create('m1', 'u1', { name: 'A', type: 'bank' }),
    ).rejects.toThrow('owner');
    await expect(
      manager.create('m1', 'u1', { name: 'A', type: 'bank', outlet_id: 'o2' }),
    ).rejects.toThrow('access');
    await expect(
      setup().service.create('m1', 'u1', { name: 'A', type: 'cash' }),
    ).rejects.toThrow('outlet');
  });

  it('refuses a second drawer', async () => {
    const { service } = setup({ drawers: 1 });
    await expect(
      service.create('m1', 'u1', {
        name: 'Laci 2',
        type: 'cash',
        outlet_id: 'o1',
      }),
    ).rejects.toThrow('sudah punya laci');
  });

  it('keeps the type once used', async () => {
    for (const used of [{ entries: 1 }, { mapped: 1 }]) {
      await expect(
        update(setup(used).service, { type: 'ewallet' }),
      ).rejects.toThrow('Jenis');
    }
  });

  it('deactivates only an empty, unmapped wallet', async () => {
    const off = { is_active: false };
    await expect(update(setup({ mapped: 1 }).service, off)).rejects.toThrow(
      'metode bayar',
    );
    await expect(update(setup({ balance: 1 }).service, off)).rejects.toThrow(
      'nol',
    );
    await expect(update(setup().service, off)).resolves.toMatchObject(off);
  });

  it('never routes cash to an account or the reverse', async () => {
    const { service, tx } = setup();
    await expect(
      service.setPaymentWallets('o1', 'm1', 'u1', {
        methods: [{ payment_method: 'cash', wallet_id: 'w1' }],
      }),
    ).rejects.toThrow('laci');
    expect(tx.outlet_payment_wallets.upsert).not.toHaveBeenCalled();
  });
});
