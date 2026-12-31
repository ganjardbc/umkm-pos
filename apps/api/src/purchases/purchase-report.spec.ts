import { PurchaseReportService } from './purchase-report.service';

const item = (over: object) => ({
  product_id: 'p1',
  product_name_snapshot: 'Kopi lama',
  products: { name: 'Kopi' },
  qty: 10,
  subtotal: '50000',
  ...over,
});
const purchase = (over: object) => ({
  supplier_id: 's1',
  suppliers: { name: 'Toko A' },
  outlets: { name: 'Pusat' },
  purchased_on: new Date('2026-01-02'),
  due_on: null,
  cancelled_at: null,
  invoice_no: null,
  total: '50000',
  purchase_items: [item({})],
  purchase_payments: [],
  ...over,
});

const setup = (scope: 'all' | string[]) => {
  const prisma = {
    purchases: {
      findMany: jest.fn().mockResolvedValue([
        purchase({
          purchase_payments: [{ wallet_entries: { amount: '20000' } }],
        }),
        purchase({
          total: '90000',
          purchase_items: [
            item({ qty: 10, subtotal: '60000' }),
            item({ product_id: null, products: null, subtotal: '30000' }),
          ],
        }),
        purchase({
          supplier_id: null,
          suppliers: null,
          purchase_payments: [{ wallet_entries: { amount: '50000' } }],
        }),
      ]),
    },
    purchase_items: { findMany: jest.fn().mockResolvedValue([]) },
  };
  const wallets = { outletsWith: jest.fn().mockResolvedValue(scope) };
  return {
    prisma,
    service: new PurchaseReportService(prisma as never, wallets as never),
  };
};
const period = { date_from: '2026-01-01', date_to: '2026-01-31' };

describe('PurchaseReportService', () => {
  it('adds up per supplier and per product', async () => {
    const report = await setup('all').service.report('m1', 'u1', period);
    expect(report.totals).toEqual({
      purchase_count: 3,
      total: 190000,
      paid: 70000,
      debt: 120000,
    });
    expect(report.suppliers).toEqual([
      {
        supplier_id: 's1',
        name: 'Toko A',
        purchase_count: 2,
        total: 140000,
        paid: 20000,
        debt: 120000,
      },
      expect.objectContaining({ supplier_id: null, total: 50000, debt: 0 }),
    ]);
    expect(report.products).toEqual([
      { product_id: 'p1', name: 'Kopi', qty: 30, total: 160000 },
      { product_id: null, name: 'Kopi lama', qty: 10, total: 30000 },
    ]);
  });

  it('exports one row per item, adding up to the same total', async () => {
    const rows = await setup('all').service.rows('m1', 'u1', period);
    expect(rows).toHaveLength(4);
    expect(rows.reduce((a, r) => a + r.Subtotal, 0)).toBe(190000);
    expect(rows[0]).toMatchObject({
      Tanggal: '2026-01-02',
      'Harga per buah': 5000,
      'Status pembelian': 'Dibayar sebagian',
    });
  });

  it('stays inside the outlets of the user', async () => {
    const { service, prisma } = setup(['o1']);
    await expect(
      service.report('m1', 'u1', { ...period, outlet_id: 'o2' }),
    ).rejects.toThrow('access');
    expect(prisma.purchases.findMany).not.toHaveBeenCalled();

    await service.report('m1', 'u1', period);
    expect(prisma.purchases.findMany.mock.calls[0][0].where).toMatchObject({
      merchant_id: 'm1',
      cancelled_at: null,
      outlet_id: { in: ['o1'] },
    });
    await service.priceHistory('m1', 'u1', 'p1');
    expect(prisma.purchase_items.findMany.mock.calls[0][0].where).toEqual({
      product_id: 'p1',
      purchases: {
        merchant_id: 'm1',
        cancelled_at: null,
        outlet_id: { in: ['o1'] },
      },
    });
  });

  it('refuses a period that ends before it starts', async () => {
    await expect(
      setup('all').service.report('m1', 'u1', {
        date_from: '2026-02-01',
        date_to: '2026-01-01',
      }),
    ).rejects.toThrow('date_from');
  });
});
