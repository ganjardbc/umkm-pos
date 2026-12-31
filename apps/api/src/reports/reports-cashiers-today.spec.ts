import { ReportsService } from './reports.service';

const sale = (cashierId: string | null, at: string) => ({
  occurred_at: new Date(at),
  transactions: { cashier_id: cashierId, cashier: { name: `n-${cashierId}` } },
});

const setup = (sales: unknown[], outlet: unknown = { id: 'o1' }) => {
  const prisma = {
    outlets: { findFirst: jest.fn().mockResolvedValue(outlet) },
    wallet_entries: { findMany: jest.fn().mockResolvedValue(sales) },
  };
  return { prisma, service: new ReportsService(prisma as any, {} as any) };
};

describe('cashiers today', () => {
  it('counts per cashier and keeps the newest sale time', async () => {
    const { service } = setup([
      sale('b', '2026-12-31T05:00:00Z'),
      sale('a', '2026-12-31T04:00:00Z'),
      sale('b', '2026-12-31T03:00:00Z'),
      sale(null, '2026-12-31T02:00:00Z'),
    ]);
    await expect(service.getCashiersToday('m1', 'o1')).resolves.toEqual([
      {
        cashier_id: 'b',
        name: 'n-b',
        total_transactions: 2,
        last_transaction_at: new Date('2026-12-31T05:00:00Z'),
      },
      {
        cashier_id: 'a',
        name: 'n-a',
        total_transactions: 1,
        last_transaction_at: new Date('2026-12-31T04:00:00Z'),
      },
    ]);
  });

  it('refuses a missing outlet and another merchant outlet', async () => {
    const { service, prisma } = setup([], null);
    await expect(service.getCashiersToday('m1')).rejects.toThrow('required');
    await expect(service.getCashiersToday('m1', 'x')).rejects.toThrow(
      'not found',
    );
    expect(prisma.wallet_entries.findMany).not.toHaveBeenCalled();
  });
});
