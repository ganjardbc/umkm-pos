import { SuppliersService } from './suppliers.service';

// The shared mock has no SQL helpers; the query itself needs a real database.
jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn(),
  Prisma: { empty: '', sql: jest.fn(), join: jest.fn() },
}));

const setup = (scope: 'all' | string[], found: unknown = { id: 's1' }) => {
  const prisma = {
    suppliers: {
      findFirst: jest.fn().mockResolvedValue(found),
      create: jest.fn(({ data }) => Promise.resolve(data)),
      update: jest.fn(({ data }) => Promise.resolve(data)),
    },
    $queryRaw: jest.fn().mockResolvedValue([
      {
        supplier_id: 's1',
        is_active: 1,
        purchase_count: 2n,
        debt: '80000.10',
        overdue: '0',
        due_soon: '80000.10',
      },
      {
        supplier_id: 's2',
        is_active: 0,
        purchase_count: 1n,
        debt: '5000.20',
        overdue: '5000.20',
        due_soon: '0',
      },
    ]),
  };
  const wallets = { outletsWith: jest.fn().mockResolvedValue(scope) };
  return {
    prisma,
    service: new SuppliersService(prisma as never, wallets as never),
  };
};

describe('SuppliersService', () => {
  it('cleans what is typed and refuses a blank name', async () => {
    const { service } = setup('all');
    await expect(
      service.create('m1', 'u1', { name: ' Toko A ', phone: '0812-3456-789' }),
    ).resolves.toMatchObject({ name: 'Toko A', phone: '628123456789' });
    expect(() => service.create('m1', 'u1', { name: '  ' })).toThrow('Name');
  });

  it('only changes a supplier of the merchant, and only the sent fields', async () => {
    const { service, prisma } = setup('all');
    const data = await service.update('s1', 'm1', 'u1', { is_active: false });
    expect(data).toMatchObject({ is_active: false, name: undefined });
    expect(prisma.suppliers.findFirst.mock.calls[0][0].where).toEqual({
      id: 's1',
      merchant_id: 'm1',
    });
    await expect(
      setup('all', null).service.update('s1', 'm2', 'u1', {}),
    ).rejects.toThrow('not found');
  });

  it('adds up debts and stays inside the outlets of the user', async () => {
    await expect(
      setup('all').service.payables('m1', 'u1'),
    ).resolves.toMatchObject({
      total_debt: 85000.3,
      total_overdue: 5000.2,
      total_due_soon: 80000.1,
    });

    const { service, prisma } = setup(['o1']);
    await expect(service.payables('m1', 'u1', 'o2')).rejects.toThrow('access');
    expect(prisma.$queryRaw).not.toHaveBeenCalled();

    const none = setup([]);
    await expect(none.service.payables('m1', 'u1')).resolves.toMatchObject({
      total_debt: 0,
    });
    expect(none.prisma.$queryRaw).not.toHaveBeenCalled();
  });
});
