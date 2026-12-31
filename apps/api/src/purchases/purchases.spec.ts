import {
  averageCost,
  PurchasesService,
  purchaseState,
} from './purchases.service';

const dto = (over: object = {}) =>
  ({
    outlet_id: 'o1',
    purchased_on: '2026-01-02',
    items: [{ product_id: 'p1', qty: 30, subtotal: 180000 }],
    client_ref: 'ref',
    ...over,
  }) as never;

describe('purchases', () => {
  it('averages the cost, or takes the price when there is nothing to average', () => {
    expect(averageCost(10, 5000, 30, 180000)).toBe(5750);
    expect(averageCost(0, 5000, 48, 120000)).toBe(2500);
    expect(averageCost(-3, 5000, 48, 120000)).toBe(2500);
    expect(averageCost(10, 0, 48, 120000)).toBe(2500);
    expect(averageCost(1, 100, 2, 100)).toBe(66.67);
  });

  it('derives the status from what was paid', () => {
    const p = {
      total: '100',
      due_on: new Date('2020-01-01'),
      cancelled_at: null,
    };
    expect(purchaseState(p, 0)).toMatchObject({
      status: 'unpaid',
      debt: 100,
      is_overdue: true,
    });
    expect(purchaseState(p, 40)).toMatchObject({ status: 'partial', debt: 60 });
    expect(purchaseState(p, 100)).toMatchObject({
      status: 'paid',
      is_overdue: false,
    });
    expect(purchaseState({ ...p, cancelled_at: new Date() }, 0)).toMatchObject({
      status: 'cancelled',
      debt: 0,
      is_overdue: false,
    });
  });

  it('refuses a wrong purchase before touching the database', async () => {
    const prisma = {
      purchases: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn(),
    };
    const service = new PurchasesService(
      prisma as never,
      {} as never,
      {} as never,
    );
    const refuse = (over: object, message: string) =>
      expect(service.create('m1', 'u1', dto(over))).rejects.toThrow(message);
    await refuse({}, 'Pilih supplier');
    await refuse({ payment: { wallet_id: 'w1', amount: 180001 } }, 'melebihi');
    await refuse({ payment: { wallet_id: 'w1', amount: 1 } }, 'Pilih supplier');
    await refuse({ purchased_on: '2999-01-01' }, 'future');
    await refuse({ due_on: '2026-01-01' }, 'due_on');
    await refuse(
      { items: [{ product_id: 'p1', qty: 1, subtotal: 0 }] },
      'Total',
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
