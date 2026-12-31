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

jest.mock('../common/utils/lock-products');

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

  describe('linkSpending', () => {
    const run = async (over: { amount?: number; free?: number } = {}) => {
      const tx = {
        $queryRaw: jest.fn(),
        purchases: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'b1',
            outlet_id: 'o1',
            total: '100',
            cancelled_at: null,
            purchase_payments: [{ wallet_entry_id: 'old' }],
          }),
        },
        wallet_entries: {
          findMany: jest.fn(({ where }: { where: { id?: unknown } }) =>
            Promise.resolve(
              where.id
                ? [{ amount: over.amount ?? 60, wallets: { id: 'w1' } }]
                : [{ amount: '40' }],
            ),
          ),
          count: jest.fn().mockResolvedValue(over.free ?? 1),
        },
        purchase_payments: { createMany: jest.fn() },
      };
      const prisma = {
        ...tx,
        $transaction: (work: (t: unknown) => unknown) => work(tx),
      };
      const service = new PurchasesService(
        prisma as never,
        {
          lockWallets: jest.fn(),
          outletsWith: jest.fn().mockResolvedValue(['o1']),
        } as never,
        {} as never,
        {} as never,
      );
      jest.spyOn(service, 'findOne').mockResolvedValue({} as never);
      await service.linkSpending('b1', 'm1', 'u1', ['old', 'new']);
      return tx.purchase_payments.createMany.mock.calls[0][0].data;
    };

    it('links only what is not linked yet', async () => {
      expect(await run()).toEqual([
        { wallet_entry_id: 'new', purchase_id: 'b1', created_by: 'u1' },
      ]);
    });

    it('refuses more than the debt, or an entry corrected meanwhile', async () => {
      await expect(run({ amount: 61 })).rejects.toThrow('sisa utang (60)');
      await expect(run({ free: 0 })).rejects.toThrow('dikoreksi');
    });
  });

  describe('update', () => {
    const run = async (dto: object, cost = 5750) => {
      const tx = {
        $queryRaw: jest.fn(),
        purchases: {
          findFirst: jest.fn().mockResolvedValue({
            supplier_id: 's1',
            total: '180000',
            purchased_on: new Date('2026-01-02'),
            cancelled_at: null,
          }),
          update: jest.fn(),
        },
        wallet_entries: {
          findMany: jest.fn().mockResolvedValue([{ amount: '100000' }]),
        },
        purchase_items: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'i1',
              product_id: 'p1',
              qty: 30,
              subtotal: '180000',
              stock_before: 10,
              cost_before: '5000',
              cost_after: '5750',
            },
          ]),
          update: jest.fn(),
        },
        products: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ id: 'p1', name: 'Kopi', cost }]),
          update: jest.fn(),
        },
      };
      const service = new PurchasesService(
        {
          $transaction: (work: (t: unknown) => unknown) => work(tx),
        } as never,
        {} as never,
        {} as never,
        {} as never,
      );
      jest.spyOn(service, 'findOne').mockResolvedValue({} as never);
      const result = await service.update('b1', 'm1', 'u1', dto);
      return { tx, result };
    };
    const price = (subtotal: number) => ({ items: [{ id: 'i1', subtotal }] });

    it('recalculates total and cost from the stock at the time', async () => {
      const { tx, result } = await run(price(150000));
      expect(tx.products.update.mock.calls[0][0].data.cost).toBe(5000);
      expect(tx.purchases.update.mock.calls[0][0].data.total).toBe(150000);
      expect(result.cost_kept).toEqual([]);
    });

    it('leaves a cost that changed since, and one whose price did not', async () => {
      const other = await run(price(150000), 6000);
      expect(other.tx.products.update).not.toHaveBeenCalled();
      expect(other.result.cost_kept).toEqual(['Kopi']);
      const same = await run({ ...price(180000), note: 'x' }, 6000);
      expect(same.tx.purchase_items.update).not.toHaveBeenCalled();
      expect(same.result.cost_kept).toEqual([]);
    });

    it('refuses a total below what was paid, or a debt without supplier', async () => {
      await expect(run(price(99999))).rejects.toThrow('sudah dibayar');
      await expect(run({ supplier_id: null })).rejects.toThrow('supplier');
      await expect(run({ due_on: '2026-01-01' })).rejects.toThrow('due_on');
    });
  });

  describe('cancel', () => {
    const run = async (stock: number, cost: number) => {
      const tx = {
        $queryRaw: jest.fn(),
        purchases: {
          findFirst: jest.fn().mockResolvedValue({ id: 'b1', outlet_id: 'o1' }),
          update: jest.fn(),
        },
        wallet_entries: { findMany: jest.fn().mockResolvedValue([]) },
        purchase_items: {
          findMany: jest.fn().mockResolvedValue([
            {
              product_id: 'p1',
              product_name_snapshot: 'Kopi',
              qty: 30,
              cost_before: '5000',
              cost_after: '5750',
            },
          ]),
        },
        outlet_product_inventory: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ product_id: 'p1', stock_qty: stock }]),
          update: jest.fn().mockResolvedValue({ stock_qty: stock - 30 }),
        },
        inventory_movements: { create: jest.fn() },
        products: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ id: 'p1', name: 'Kopi', cost }]),
          update: jest.fn(),
        },
      };
      const prisma = {
        ...tx,
        $transaction: (work: (t: unknown) => unknown) => work(tx),
      };
      const service = new PurchasesService(
        prisma as never,
        { lockWallets: jest.fn().mockResolvedValue([]) } as never,
        {} as never,
        { reverseLocked: jest.fn() } as never,
      );
      jest.spyOn(service, 'findOne').mockResolvedValue({} as never);
      return { tx, result: await service.cancel('b1', 'm1', 'u1', 'salah') };
    };

    it('takes the stock back and restores an untouched cost', async () => {
      const { tx, result } = await run(40, 5750);
      expect(tx.products.update.mock.calls[0][0].data.cost).toBe(5000);
      expect(tx.inventory_movements.create.mock.calls[0][0].data).toMatchObject(
        {
          change_qty: -30,
          stock_after: 10,
          reason: 'purchase_cancel',
        },
      );
      expect(result.cost_kept).toEqual([]);
    });

    it('leaves a cost that changed since, and says which', async () => {
      const { tx, result } = await run(40, 6000);
      expect(tx.products.update).not.toHaveBeenCalled();
      expect(result.cost_kept).toEqual(['Kopi']);
    });

    it('refuses when the goods are already sold', async () => {
      await expect(run(29, 5750)).rejects.toThrow('Kopi');
    });
  });
});
