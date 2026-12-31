import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcrypt';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { TransactionsService } from './transactions.service';
import { PrismaService } from '../database/prisma.service';
import { ValidationPipe } from '../common/pipes/validation.pipe';
import { PayTransactionDto } from './dto/pay-transaction.dto';
import { WalletsService } from '../wallets/wallets.service';

jest.mock('../common/utils/lock-products');

describe('TransactionsService', () => {
  let service: TransactionsService;

  const mockPrisma = {
    outlets: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    products: {
      findMany: jest.fn(),
    },
    outlet_product_inventory: {
      findMany: jest.fn(),
      update: jest.fn(),
    },
    transactions: {
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
      findMany: jest.fn(),
    },
    user_roles: {
      findMany: jest.fn(),
    },
    role_permissions: {
      count: jest.fn(),
    },
    users: {
      findMany: jest.fn(),
    },
    customers: {
      findFirst: jest.fn(),
    },
    product_option_groups: {
      findMany: jest.fn().mockResolvedValue([]),
    },
    transaction_items: {
      createMany: jest.fn(),
    },
    inventory_movements: {
      create: jest.fn(),
    },
    outlet_payment_wallets: {
      findFirst: jest.fn(),
    },
    wallets: {
      findMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const mockWallets = {
    lockOpenSession: jest.fn(),
    recordEntry: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TransactionsService,
        {
          provide: PrismaService,
          useValue: mockPrisma,
        },
        {
          provide: WalletsService,
          useValue: mockWallets,
        },
      ],
    }).compile();

    service = module.get<TransactionsService>(TransactionsService);
    jest.clearAllMocks();
    mockPrisma.outlet_payment_wallets.findFirst.mockImplementation(
      async ({ where }: any) => ({
        wallet_id: where.payment_method === 'cash' ? 'drawer-1' : 'bank-1',
      }),
    );
    mockPrisma.wallets.findMany.mockResolvedValue([{ id: 'drawer-1' }]);
    mockPrisma.user_roles.findMany.mockResolvedValue([
      {
        user_id: 'user-1',
        outlet_id: 'outlet-1',
        roles: { name: 'cashier' },
      },
    ]);
  });

  describe('create', () => {
    const merchantId = 'merchant-1';
    const userId = 'user-1';

    it('should reject sale when outlet inventory is insufficient even if legacy product stock is high', async () => {
      mockPrisma.outlets.findFirst.mockResolvedValue({
        id: 'outlet-1',
        merchant_id: merchantId,
      });

      mockPrisma.products.findMany.mockResolvedValue([
        {
          id: 'product-1',
          merchant_id: merchantId,
          name: 'Product 1',
          price: 10000,
          stock_qty: 100,
          is_active: true,
        },
      ]);

      mockPrisma.outlet_product_inventory.findMany.mockResolvedValue([
        {
          id: 'inv-1',
          merchant_id: merchantId,
          outlet_id: 'outlet-1',
          product_id: 'product-1',
          stock_qty: 1,
          is_active: true,
        },
      ]);

      await expect(
        service.create(
          {
            outlet_id: 'outlet-1',
            payment_method: 'cash',
            cash_received: 50000,
            change_amount: 30000,
            items: [{ product_id: 'product-1', qty: 2 }],
          },
          merchantId,
          userId,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should perform outlet stock decrement and write inventory movement on successful sale', async () => {
      mockPrisma.outlets.findFirst.mockResolvedValue({
        id: 'outlet-1',
        merchant_id: merchantId,
      });

      mockPrisma.products.findMany.mockResolvedValue([
        {
          id: 'product-1',
          merchant_id: merchantId,
          name: 'Product 1',
          price: 10000,
          stock_qty: 100,
          is_active: true,
        },
      ]);

      mockPrisma.outlet_product_inventory.findMany.mockResolvedValue([
        {
          id: 'inv-1',
          merchant_id: merchantId,
          outlet_id: 'outlet-1',
          product_id: 'product-1',
          stock_qty: 10,
          is_active: true,
        },
      ]);

      mockPrisma.$transaction.mockImplementation(async (callback: any) => {
        const tx = {
          transactions: {
            create: jest.fn().mockResolvedValue({ id: 'tx-1' }),
          },
          transaction_items: {
            createMany: jest.fn().mockResolvedValue({ count: 1 }),
          },
          outlet_product_inventory: {
            update: jest.fn().mockResolvedValue({}),
          },
          inventory_movements: {
            create: jest.fn().mockResolvedValue({}),
          },
        };

        const result = await callback(tx);

        expect(tx.outlet_product_inventory.update).toHaveBeenCalledWith(
          expect.objectContaining({
            where: {
              outlet_id_product_id: {
                outlet_id: 'outlet-1',
                product_id: 'product-1',
              },
            },
          }),
        );
        expect(tx.inventory_movements.create).toHaveBeenCalled();

        return result;
      });

      mockPrisma.transactions.findFirst.mockResolvedValue({
        id: 'tx-1',
        transaction_items: [],
      });

      const result = await service.create(
        {
          outlet_id: 'outlet-1',
          payment_method: 'cash',
          cash_received: 50000,
          change_amount: 40000,
          items: [{ product_id: 'product-1', qty: 1 }],
        },
        merchantId,
        userId,
      );

      expect(result).toBeDefined();
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    });
  });

  describe('create idempotency (client_ref)', () => {
    const dto = {
      outlet_id: 'outlet-1',
      payment_method: 'cash',
      client_ref: '550e8400-e29b-41d4-a716-446655440099',
      items: [{ product_id: 'product-1', qty: 1 }],
    };
    const existing = { id: 'tx-1', transaction_items: [] };
    const create = () => service.create(dto, 'merchant-1', 'user-1');

    beforeEach(() => {
      mockPrisma.transactions.findFirst.mockReset();
    });

    it('returns the existing transaction on a resend, without selling again', async () => {
      mockPrisma.transactions.findFirst.mockResolvedValue(existing);
      await expect(create()).resolves.toBe(existing);
      expect(mockPrisma.transactions.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            client_ref: dto.client_ref,
            outlet_id: 'outlet-1',
            user_id: 'user-1',
          },
        }),
      );
      expect(mockPrisma.products.findMany).not.toHaveBeenCalled();
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    const failCreate = (error: unknown) =>
      mockPrisma.outlets.findFirst.mockRejectedValue(error);

    it('returns the winner when a concurrent request committed first', async () => {
      failCreate({ code: 'P2002' });
      mockPrisma.transactions.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(existing);
      await expect(create()).resolves.toBe(existing);
    });

    it('answers 409 when the ref is taken by someone else', async () => {
      failCreate({ code: 'P2002' });
      mockPrisma.transactions.findFirst.mockResolvedValue(null);
      await expect(create()).rejects.toThrow(ConflictException);
    });

    it('keeps other errors as they are', async () => {
      failCreate(new BadRequestException('nope'));
      mockPrisma.transactions.findFirst.mockResolvedValue(null);
      await expect(create()).rejects.toThrow(BadRequestException);
    });
  });

  describe('cancel', () => {
    const merchantId = 'merchant-1';
    const userId = 'user-1';

    it('should restore stock only to transaction outlet and write inventory movement', async () => {
      mockPrisma.role_permissions.count.mockResolvedValue(1);
      mockPrisma.outlets.findMany.mockResolvedValue([{ id: 'outlet-1' }]);
      mockPrisma.transactions.findFirst.mockResolvedValue({
        id: 'tx-1',
        outlet_id: 'outlet-1',
        is_cancelled: false,
        transaction_items: [
          {
            product_id: 'product-1',
            qty: 2,
          },
        ],
      });

      mockPrisma.$transaction.mockImplementation(async (callback: any) => {
        const tx = {
          wallet_entries: { findFirst: jest.fn().mockResolvedValue(null) },
          transactions: {
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          },
          outlet_product_inventory: {
            update: jest.fn().mockResolvedValue({}),
          },
          inventory_movements: {
            create: jest.fn().mockResolvedValue({}),
          },
        };

        const result = await callback(tx);

        expect(tx.transactions.updateMany).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              is_cancelled: true,
              cancel_reason: 'salah input',
              cancelled_by: 'user-1',
              cancel_approved_by: 'user-1',
            }),
          }),
        );
        expect(tx.outlet_product_inventory.update).toHaveBeenCalledWith(
          expect.objectContaining({
            where: {
              outlet_id_product_id: {
                outlet_id: 'outlet-1',
                product_id: 'product-1',
              },
            },
          }),
        );
        expect(tx.inventory_movements.create).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              outlet_id: 'outlet-1',
              reason: 'sale_cancel',
              ref_type: 'transaction_cancel',
              ref_id: 'tx-1',
            }),
          }),
        );

        return result;
      });

      mockPrisma.transactions.findFirst.mockResolvedValueOnce({
        id: 'tx-1',
        outlet_id: 'outlet-1',
        is_cancelled: false,
        transaction_items: [
          {
            product_id: 'product-1',
            qty: 2,
          },
        ],
      });
      mockPrisma.transactions.findFirst.mockResolvedValueOnce({
        id: 'tx-1',
        outlet_id: 'outlet-1',
        is_cancelled: true,
        transaction_items: [
          {
            product_id: 'product-1',
            qty: 2,
          },
        ],
      });

      const result = await service.cancel('tx-1', merchantId, userId, {
        reason: '  salah input ',
      });
      expect(result).toBeDefined();
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    });
  });

  describe('cancel approval (PIN)', () => {
    const merchantId = 'merchant-1';
    const userId = 'cashier-1';

    const setup = async (opts: {
      callerApproves?: boolean;
      approvers?: any[];
    }) => {
      mockPrisma.outlets.findMany.mockResolvedValue([{ id: 'outlet-1' }]);
      mockPrisma.role_permissions.count.mockResolvedValue(
        opts.callerApproves ? 1 : 0,
      );
      mockPrisma.users.findMany.mockResolvedValue(opts.approvers ?? []);
      mockPrisma.transactions.findFirst.mockResolvedValue({
        id: 'tx-1',
        outlet_id: 'outlet-1',
        is_cancelled: false,
        payment_method: 'pending',
        transaction_items: [],
      });
      const updates: any[] = [];
      mockPrisma.$transaction.mockImplementation(async (cb: any) =>
        cb({
          transactions: {
            updateMany: jest.fn(async ({ data }) => {
              updates.push(data);
              return { count: 1 };
            }),
          },
        }),
      );
      return updates;
    };

    const cancel = (dto: any) =>
      service.cancel('tx-1', merchantId, userId, {
        reason: 'salah input',
        ...dto,
      });

    it('lets an approver cancel without a PIN and records self-approval', async () => {
      const updates = await setup({ callerApproves: true });
      await cancel({});
      expect(updates[0]).toMatchObject({
        cancelled_by: userId,
        cancel_approved_by: userId,
      });
      expect(mockPrisma.users.findMany).not.toHaveBeenCalled();
    });

    it('requires a PIN from a caller who cannot approve', async () => {
      await setup({});
      await expect(cancel({})).rejects.toThrow(ForbiddenException);
    });

    it('accepts a manager PIN and records the manager as approver', async () => {
      const updates = await setup({
        approvers: [
          { id: 'mgr-1', pin_hash: await bcrypt.hash('111111', 4) },
          { id: 'mgr-2', pin_hash: await bcrypt.hash('222222', 4) },
        ],
      });
      await cancel({ approver_pin: '222222' });
      expect(updates[0]).toMatchObject({
        cancelled_by: userId,
        cancel_approved_by: 'mgr-2',
        cancel_reason: 'salah input',
      });
    });

    it('rejects a wrong PIN without cancelling', async () => {
      await setup({
        approvers: [{ id: 'mgr-1', pin_hash: await bcrypt.hash('111111', 4) }],
      });
      await expect(cancel({ approver_pin: '999999' })).rejects.toThrow(
        ForbiddenException,
      );
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('fails clearly when no manager has a PIN set', async () => {
      await setup({ approvers: [] });
      await expect(cancel({ approver_pin: '111111' })).rejects.toThrow(
        BadRequestException,
      );
    });

    it('locks the caller out after 5 wrong PINs, even for the right one', async () => {
      await setup({
        approvers: [{ id: 'mgr-1', pin_hash: await bcrypt.hash('111111', 4) }],
      });
      for (let i = 0; i < 5; i++) {
        await expect(cancel({ approver_pin: '000000' })).rejects.toThrow(
          ForbiddenException,
        );
      }
      await expect(cancel({ approver_pin: '111111' })).rejects.toMatchObject({
        status: 429,
      });
    });
  });

  describe('product options', () => {
    const merchantId = 'merchant-1';
    const userId = 'user-1';

    const groups = [
      {
        id: 'g-size',
        product_id: 'product-1',
        name: 'Ukuran',
        is_required: true,
        allow_multiple: false,
        product_options: [
          { id: 'o-s', name: 'Small', price_delta: '0.00' },
          { id: 'o-l', name: 'Large', price_delta: '5000.00' },
        ],
      },
      {
        id: 'g-top',
        product_id: 'product-1',
        name: 'Topping',
        is_required: false,
        allow_multiple: true,
        product_options: [
          { id: 'o-boba', name: 'Boba', price_delta: '3000.00' },
          { id: 'o-keju', name: 'Keju', price_delta: '2000.00' },
        ],
      },
    ];

    const setup = () => {
      mockPrisma.outlets.findFirst.mockResolvedValue({ id: 'outlet-1' });
      mockPrisma.products.findMany.mockResolvedValue([
        { id: 'product-1', name: 'Kopi', price: 10000, is_active: true },
      ]);
      mockPrisma.outlet_product_inventory.findMany.mockResolvedValue([
        { outlet_id: 'outlet-1', product_id: 'product-1', stock_qty: 10 },
      ]);
      mockPrisma.product_option_groups.findMany.mockResolvedValue(groups);
      const items: any[] = [];
      const created: any[] = [];
      mockPrisma.$transaction.mockImplementation(async (cb: any) =>
        cb({
          transactions: {
            create: jest.fn(async ({ data }) => {
              created.push(data);
              return { id: 'tx-1' };
            }),
          },
          transaction_items: {
            createMany: jest.fn(async ({ data }) => {
              items.push(...data);
            }),
          },
          outlet_product_inventory: {
            update: jest.fn().mockResolvedValue({ stock_qty: 9 }),
          },
          inventory_movements: { create: jest.fn() },
        }),
      );
      mockPrisma.transactions.findFirst.mockResolvedValue({ id: 'tx-1' });
      return { items, created };
    };

    // Cash payment needs exact change, so pay-later keeps these tests about options only.
    const order = (option_ids: string[] | undefined, qty = 1) =>
      service.create(
        {
          outlet_id: 'outlet-1',
          payment_method: 'pending',
          pay_now: false,
          items: [{ product_id: 'product-1', qty, option_ids }],
        } as any,
        merchantId,
        userId,
      );

    it('prices the line as base + chosen deltas and snapshots the options', async () => {
      const { items, created } = setup();
      await order(['o-l', 'o-boba', 'o-keju'], 2);
      expect(items[0].price_snapshot).toBe(20000);
      expect(items[0].subtotal).toBe(40000);
      expect(created[0].total_amount).toBe(40000);
      expect(items[0].options_snapshot).toEqual([
        {
          option_id: 'o-l',
          group_name: 'Ukuran',
          name: 'Large',
          price_delta: 5000,
        },
        {
          option_id: 'o-boba',
          group_name: 'Topping',
          name: 'Boba',
          price_delta: 3000,
        },
        {
          option_id: 'o-keju',
          group_name: 'Topping',
          name: 'Keju',
          price_delta: 2000,
        },
      ]);
    });

    it('rejects a missing required group', async () => {
      setup();
      await expect(order(['o-boba'])).rejects.toThrow(BadRequestException);
      await expect(order(undefined)).rejects.toThrow(/"Ukuran" is required/);
    });

    it('rejects two choices in a single-choice group', async () => {
      setup();
      await expect(order(['o-s', 'o-l'])).rejects.toThrow(
        /allows only one choice/,
      );
    });

    it('rejects an option that does not belong to the product', async () => {
      setup();
      await expect(order(['o-s', 'o-foreign'])).rejects.toThrow(
        /Unknown option/,
      );
    });

    it('products without option groups keep working and store no snapshot', async () => {
      const { items } = setup();
      mockPrisma.product_option_groups.findMany.mockResolvedValue([]);
      await order(undefined);
      expect(items[0].price_snapshot).toBe(10000);
      expect(items[0].options_snapshot).toBeUndefined();
    });

    it('pay-later reuses the stored snapshot even if the option was removed since', async () => {
      setup();
      mockPrisma.product_option_groups.findMany.mockResolvedValue([]);
      mockPrisma.transactions.findFirst.mockResolvedValue({
        id: 'tx-1',
        outlet_id: 'outlet-1',
        is_cancelled: false,
        payment_method: 'pending',
        total_amount: '15000.00',
        transaction_items: [
          {
            product_id: 'product-1',
            qty: 1,
            options_snapshot: [
              {
                option_id: 'gone',
                group_name: 'Ukuran',
                name: 'Large',
                price_delta: 5000,
              },
            ],
          },
        ],
      });
      mockPrisma.$transaction.mockImplementation(async (cb: any) =>
        cb({
          transactions: { updateMany: jest.fn(async () => ({ count: 1 })) },
          outlet_product_inventory: {
            update: jest.fn().mockResolvedValue({ stock_qty: 9 }),
          },
          inventory_movements: { create: jest.fn() },
        }),
      );
      // 10000 + 5000 delta from the snapshot, so exactly 15000 must be tendered.
      await expect(
        service.payTransaction(
          'tx-1',
          { payment_method: 'cash', cash_received: 15000, change_amount: 0 },
          merchantId,
          userId,
        ),
      ).resolves.toBeDefined();
    });
  });

  describe('customer link', () => {
    const merchantId = 'merchant-1';
    const userId = 'user-1';

    const setup = (customer: any) => {
      mockPrisma.outlets.findFirst.mockResolvedValue({ id: 'outlet-1' });
      mockPrisma.products.findMany.mockResolvedValue([
        { id: 'product-1', name: 'P', price: 10000, is_active: true },
      ]);
      mockPrisma.outlet_product_inventory.findMany.mockResolvedValue([
        { outlet_id: 'outlet-1', product_id: 'product-1', stock_qty: 10 },
      ]);
      mockPrisma.customers.findFirst.mockResolvedValue(customer);
      const created: any[] = [];
      mockPrisma.$transaction.mockImplementation(async (cb: any) =>
        cb({
          transactions: {
            create: jest.fn(async ({ data }) => {
              created.push(data);
              return { id: 'tx-1' };
            }),
          },
          transaction_items: { createMany: jest.fn() },
          outlet_product_inventory: {
            update: jest.fn().mockResolvedValue({ stock_qty: 9 }),
          },
          inventory_movements: { create: jest.fn() },
        }),
      );
      mockPrisma.transactions.findFirst.mockResolvedValue({ id: 'tx-1' });
      return created;
    };

    const order = (customer_id?: string) =>
      service.create(
        {
          outlet_id: 'outlet-1',
          payment_method: 'pending',
          pay_now: false,
          customer_id,
          items: [{ product_id: 'product-1', qty: 1 }],
        } as any,
        merchantId,
        userId,
      );

    it('stores the customer id and a name/phone snapshot', async () => {
      const created = setup({
        id: 'c-1',
        name: 'Bu Sari',
        phone: '6281234567890',
      });
      await order('c-1');
      expect(created[0]).toMatchObject({
        customer_id: 'c-1',
        customer_name_snapshot: 'Bu Sari',
        customer_phone_snapshot: '6281234567890',
      });
      expect(mockPrisma.customers.findFirst).toHaveBeenCalledWith({
        where: { id: 'c-1', merchant_id: merchantId },
      });
    });

    it('rejects a customer of another merchant', async () => {
      setup(null);
      await expect(order('c-9')).rejects.toThrow(NotFoundException);
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('works without a customer', async () => {
      const created = setup(null);
      await order(undefined);
      expect(created[0]).toMatchObject({
        customer_id: null,
        customer_name_snapshot: null,
      });
      expect(mockPrisma.customers.findFirst).not.toHaveBeenCalled();
    });
  });

  describe('refund on cancel', () => {
    const merchantId = 'merchant-1';
    const userId = 'user-1';

    const setup = ({
      sale = { wallet_id: 'drawer-1', amount: 30000 } as any,
      method = 'cash',
      session = 'session-1' as string | null,
      claimed = 1,
      active = true,
    } = {}) => {
      mockPrisma.role_permissions.count.mockResolvedValue(1);
      mockPrisma.outlets.findMany.mockResolvedValue([{ id: 'outlet-1' }]);
      mockPrisma.transactions.findFirst.mockResolvedValue({
        id: 'abcdef12-0000',
        outlet_id: 'outlet-1',
        is_cancelled: false,
        payment_method: method,
        transaction_items: [],
      });
      mockWallets.lockOpenSession.mockResolvedValue(session);
      const wallets: Record<string, string> = {
        'drawer-1': 'cash',
        'bank-1': 'bank',
      };
      mockPrisma.$transaction.mockImplementation(async (cb: any) =>
        cb({
          wallet_entries: { findFirst: jest.fn().mockResolvedValue(sale) },
          wallets: {
            findFirst: jest.fn(async ({ where }: any) =>
              wallets[where.id]
                ? { id: where.id, type: wallets[where.id], is_active: active }
                : null,
            ),
          },
          outlets: {
            findFirst: jest
              .fn()
              .mockResolvedValue({ cash_session_required: true }),
          },
          transactions: {
            updateMany: jest.fn().mockResolvedValue({ count: claimed }),
          },
        }),
      );
    };

    const cancel = (refund_wallet_id?: string) =>
      service.cancel('abcdef12-0000', merchantId, userId, {
        reason: 'salah input',
        refund_wallet_id,
      });

    const refund = (walletId: string) =>
      expect.objectContaining({
        walletId,
        direction: 'out',
        amount: 30000,
        category: 'refund',
        transactionId: 'abcdef12-0000',
      });

    it('pays back from the wallet that received the sale', async () => {
      setup();
      await cancel();
      expect(mockWallets.recordEntry).toHaveBeenCalledWith(
        expect.anything(),
        refund('drawer-1'),
      );
    });

    it('asks for another wallet when the original one is inactive', async () => {
      setup({ active: false });
      await expect(cancel()).rejects.toThrow('Pilih wallet lain');
      expect(mockWallets.recordEntry).not.toHaveBeenCalled();
    });

    it('lets a QRIS sale be paid back in cash', async () => {
      setup({ sale: { wallet_id: 'bank-1', amount: 30000 }, method: 'qris' });
      await cancel('drawer-1');
      expect(mockWallets.recordEntry).toHaveBeenCalledWith(
        expect.anything(),
        refund('drawer-1'),
      );
    });

    it('pays back a QRIS sale from the bank without an open drawer', async () => {
      setup({
        sale: { wallet_id: 'bank-1', amount: 30000 },
        method: 'qris',
        session: null,
      });
      await cancel();
      expect(mockWallets.recordEntry).toHaveBeenCalledWith(
        expect.anything(),
        refund('bank-1'),
      );
    });

    it('refuses a cash refund while the drawer is closed', async () => {
      setup({ session: null });
      await expect(cancel()).rejects.toThrow('Kasir belum dibuka');
      expect(mockWallets.recordEntry).not.toHaveBeenCalled();
    });

    it('refuses a wallet of another merchant', async () => {
      setup();
      await expect(cancel('someone-else')).rejects.toThrow(NotFoundException);
      expect(mockWallets.recordEntry).not.toHaveBeenCalled();
    });

    it('writes nothing for an unpaid order', async () => {
      setup({ method: 'pending' });
      await cancel();
      expect(mockWallets.recordEntry).not.toHaveBeenCalled();
    });

    it('writes nothing when the transaction changed meanwhile', async () => {
      setup({ claimed: 0 });
      await expect(cancel()).rejects.toThrow(ConflictException);
      expect(mockWallets.recordEntry).not.toHaveBeenCalled();
    });
  });

  describe('discount', () => {
    const merchantId = 'merchant-1';
    const userId = 'user-1';

    const setup = (canDiscount = true) => {
      mockPrisma.outlets.findFirst.mockResolvedValue({
        id: 'outlet-1',
        merchant_id: merchantId,
      });
      mockPrisma.products.findMany.mockResolvedValue([
        { id: 'product-1', name: 'P', price: 10000, is_active: true },
      ]);
      mockPrisma.outlet_product_inventory.findMany.mockResolvedValue([
        { outlet_id: 'outlet-1', product_id: 'product-1', stock_qty: 10 },
      ]);
      mockPrisma.role_permissions.count.mockResolvedValue(canDiscount ? 1 : 0);
      const created: any[] = [];
      mockPrisma.$transaction.mockImplementation(async (cb: any) =>
        cb({
          transactions: {
            create: jest.fn(async ({ data }) => {
              created.push(data);
              return { id: 'tx-1' };
            }),
          },
          transaction_items: { createMany: jest.fn() },
          outlet_product_inventory: {
            update: jest.fn().mockResolvedValue({ stock_qty: 9 }),
          },
          inventory_movements: { create: jest.fn() },
        }),
      );
      mockPrisma.transactions.findFirst.mockResolvedValue({ id: 'tx-1' });
      return created;
    };

    const create = (extra: any) =>
      service.create(
        {
          outlet_id: 'outlet-1',
          payment_method: 'cash',
          cash_received: 9000,
          change_amount: 0,
          items: [{ product_id: 'product-1', qty: 1 }],
          ...extra,
        } as any,
        merchantId,
        userId,
      );

    it('stores a percent discount and charges the net total', async () => {
      const created = setup();
      await create({ discount_type: 'percent', discount_value: 10 });
      expect(created[0]).toMatchObject({
        total_amount: 9000,
        discount_type: 'percent',
        discount_value: 10,
        discount_amount: 1000,
      });
    });

    it('stores a fixed amount discount', async () => {
      const created = setup();
      await create({ discount_type: 'amount', discount_value: 1000 });
      expect(created[0]).toMatchObject({
        total_amount: 9000,
        discount_amount: 1000,
      });
    });

    it('rejects cash that only covers the pre-discount shortfall', async () => {
      setup();
      await expect(
        create({
          discount_type: 'amount',
          discount_value: 1000,
          cash_received: 8000,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects a discount larger than the subtotal', async () => {
      setup();
      await expect(
        create({ discount_type: 'amount', discount_value: 10001 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects a percent above 100', async () => {
      setup();
      await expect(
        create({ discount_type: 'percent', discount_value: 101 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects a type without a value', async () => {
      setup();
      await expect(create({ discount_type: 'percent' })).rejects.toThrow(
        BadRequestException,
      );
    });

    it('rejects a discount from a role without transaction.discount', async () => {
      setup(false);
      await expect(
        create({ discount_type: 'percent', discount_value: 10 }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('keeps the discount on a pay-later order', async () => {
      const created = setup();
      await create({
        pay_now: false,
        discount_type: 'percent',
        discount_value: 10,
      });
      expect(created[0]).toMatchObject({
        payment_method: 'pending',
        total_amount: 9000,
        discount_amount: 1000,
      });
    });

    it.each([
      ['percent', 10, 9000, 1000],
      ['amount', 1000, 10000, 0],
      [null, null, 10000, 0],
    ])(
      'items added to an order with a %s discount',
      async (discount_type, discount_value, total, discount) => {
        setup();
        mockPrisma.transactions.findFirst.mockResolvedValue({
          id: 'tx-1',
          outlet_id: 'outlet-1',
          payment_method: 'pending',
          discount_type,
          discount_value,
        });
        const update = jest.fn().mockResolvedValue({ id: 'tx-1' });
        mockPrisma.$transaction.mockImplementation(async (cb: any) =>
          cb({
            $queryRaw: jest.fn(),
            transaction_items: { createMany: jest.fn() },
            transactions: { update },
          }),
        );
        await service.addItemsToCatalogOrder(
          'tx-1',
          [{ product_id: 'product-1', qty: 1 }] as any,
          merchantId,
        );
        expect(update.mock.calls[0][0].data).toMatchObject({
          total_amount: { increment: total },
          discount_amount: { increment: discount },
        });
      },
    );

    it('no discount keeps the old behaviour and skips the permission check', async () => {
      const created = setup(false);
      await create({ cash_received: 10000 });
      expect(created[0]).toMatchObject({
        total_amount: 10000,
        discount_type: null,
        discount_amount: 0,
      });
      expect(mockPrisma.role_permissions.count).not.toHaveBeenCalled();
    });
  });

  describe('money ledger and cash session', () => {
    const merchantId = 'merchant-1';
    const userId = 'user-1';

    const setup = ({ required = true, session = 'session-1' as any } = {}) => {
      mockPrisma.outlets.findFirst.mockResolvedValue({
        id: 'outlet-1',
        merchant_id: merchantId,
        cash_session_required: required,
      });
      mockPrisma.products.findMany.mockResolvedValue([
        {
          id: 'product-1',
          merchant_id: merchantId,
          name: 'P',
          price: 10000,
          cost: '6000.00',
          stock_qty: 100,
          is_active: true,
        },
      ]);
      mockPrisma.outlet_product_inventory.findMany.mockResolvedValue([
        {
          outlet_id: 'outlet-1',
          product_id: 'product-1',
          stock_qty: 10,
          is_active: true,
        },
      ]);
      mockWallets.lockOpenSession.mockResolvedValue(session);
      const created: any[] = [];
      const updated: any[] = [];
      const items: any[] = [];
      const stock = jest.fn().mockResolvedValue({ stock_qty: 9 });
      const tx = {
        cash_sessions: {
          findFirst: jest.fn(async () => session && { id: session }),
        },
        transactions: {
          create: jest.fn(async ({ data }) => {
            created.push(data);
            return { id: 'tx-1' };
          }),
          updateMany: jest.fn(async ({ data }) => {
            updated.push(data);
            return { count: 1 };
          }),
        },
        transaction_items: {
          createMany: jest.fn(async ({ data }) => items.push(...data)),
        },
        outlet_product_inventory: { update: stock },
        inventory_movements: { create: jest.fn() },
      };
      mockPrisma.$transaction.mockImplementation(async (cb: any) => cb(tx));
      mockPrisma.transactions.findFirst.mockResolvedValue({
        id: 'tx-1',
        outlet_id: 'outlet-1',
        is_cancelled: false,
        payment_method: 'pending',
        total_amount: '10000.00',
        transaction_items: [{ product_id: 'product-1', qty: 1 }],
      });
      return { created, updated, items, stock, tx };
    };

    const create = (extra: object = {}) =>
      service.create(
        {
          outlet_id: 'outlet-1',
          payment_method: 'cash',
          cash_received: 10000,
          change_amount: 0,
          items: [{ product_id: 'product-1', qty: 1 }],
          ...extra,
        } as any,
        merchantId,
        userId,
      );

    const pay = (dto: any) =>
      service.payTransaction(
        'tx-1',
        { cash_received: 10000, change_amount: 0, ...dto },
        merchantId,
        userId,
      );

    const entry = () => mockWallets.recordEntry.mock.calls[0][1];

    it('pay-later charges the stored total, not the current product price', async () => {
      setup();
      mockPrisma.products.findMany.mockResolvedValue([
        { id: 'product-1', name: 'P', price: 20000, is_active: true },
      ]);
      await expect(
        pay({ payment_method: 'cash', cash_received: 9000 }),
      ).rejects.toThrow('cash_received must be');
      await pay({ payment_method: 'cash' });
      expect(entry()).toMatchObject({ amount: 10000 });
    });

    it('books a POS cash sale into the drawer and the open session', async () => {
      const { created, items } = setup();
      await create();
      expect(created[0]).toMatchObject({
        cash_session_id: 'session-1',
        cashier_id: userId,
      });
      expect(entry()).toMatchObject({
        walletId: 'drawer-1',
        category: 'penjualan',
        direction: 'in',
        amount: 10000,
        transactionId: 'tx-1',
      });
      expect(items[0].cost_snapshot).toBe(6000);
    });

    it('books a non-cash sale into its mapped wallet, same session', async () => {
      const { created } = setup();
      await create({ payment_method: 'qris' });
      expect(created[0].cash_session_id).toBe('session-1');
      expect(entry().walletId).toBe('bank-1');
    });

    it('writes no entry for an unpaid order but still needs an open drawer', async () => {
      const { created } = setup();
      await create({ pay_now: false });
      expect(created[0].cash_session_id).toBeNull();
      expect(mockWallets.recordEntry).not.toHaveBeenCalled();
    });

    it.each([true, false])(
      'rejects a sale while the drawer is closed (pay_now %s)',
      async (pay_now) => {
        const { created, stock } = setup({ session: null });
        await expect(create({ pay_now })).rejects.toThrow('Kasir belum dibuka');
        expect(created).toHaveLength(0);
        expect(stock).not.toHaveBeenCalled();
      },
    );

    it('rejects a payment method the outlet has no wallet for', async () => {
      const { created } = setup();
      mockPrisma.outlet_payment_wallets.findFirst.mockResolvedValue(null);
      await expect(create({ payment_method: 'transfer' })).rejects.toThrow(
        'not available',
      );
      expect(created).toHaveLength(0);
    });

    describe('outlet without order tracking', () => {
      const untracked = (transaction: object = {}) => {
        const mocks = setup();
        const outlet = {
          id: 'outlet-1',
          merchant_id: merchantId,
          order_tracking_enabled: false,
        };
        mockPrisma.outlets.findFirst.mockResolvedValue(outlet);
        mockPrisma.outlets.findMany.mockResolvedValue([{ id: 'outlet-1' }]);
        mockPrisma.transactions.findFirst.mockResolvedValue({
          id: 'tx-1',
          outlet_id: 'outlet-1',
          outlets: outlet,
          is_cancelled: false,
          payment_method: 'pending',
          order_status: 'diterima',
          total_amount: '10000.00',
          transaction_items: [{ product_id: 'product-1', qty: 1 }],
          ...transaction,
        });
        return mocks;
      };
      const setStatus = (order_status: string) =>
        service.updateStatus('tx-1', { order_status }, merchantId, userId);

      it('completes a sale paid at the cashier, keeps pay-later open', async () => {
        const { created } = untracked();
        await create();
        await create({ pay_now: false });
        expect(created[0].order_status).toBe('selesai');
        expect(created[0].completed_at).toBeInstanceOf(Date);
        expect(created[1]).toMatchObject({
          order_status: 'diterima',
          completed_at: null,
        });
      });

      it('completes an unconfirmed QR order on payment and closes its session', async () => {
        const { updated, tx } = untracked({
          order_status: 'menunggu_konfirmasi',
          customer_session_id: 'session-qr',
        });
        const update = jest.fn();
        Object.assign(tx, { customer_sessions: { update } });
        await pay({ payment_method: 'cash' });
        expect(updated[0].order_status).toBe('selesai');
        expect(updated[0].accepted_at).toBeInstanceOf(Date);
        expect(update).toHaveBeenCalledWith(
          expect.objectContaining({ where: { id: 'session-qr' } }),
        );
      });

      it('refuses to close an unpaid order or to take a middle step', async () => {
        untracked();
        await expect(setStatus('selesai')).rejects.toThrow('Invalid status');
        await expect(setStatus('diproses')).rejects.toThrow('Invalid status');
      });

      it('closes a paid order left in a middle step', async () => {
        untracked({ order_status: 'diproses', payment_method: 'cash' });
        await setStatus('selesai');
        expect(mockPrisma.transactions.update).toHaveBeenCalled();
      });
    });

    describe('with two drawers', () => {
      const twoDrawers = (options = {}) => {
        const mocks = setup(options);
        mockPrisma.wallets.findMany.mockResolvedValue([
          { id: 'drawer-1' },
          { id: 'drawer-2' },
        ]);
        return mocks;
      };

      it.each(['cash', 'qris'])(
        'refuses a %s sale or payment that names no drawer',
        async (payment_method) => {
          const { created, updated } = twoDrawers();
          await expect(create({ payment_method })).rejects.toThrow(
            'Pilih laci kasir',
          );
          await expect(pay({ payment_method })).rejects.toThrow(
            'Pilih laci kasir',
          );
          expect([...created, ...updated]).toHaveLength(0);
        },
      );

      it.each([
        ['cash', 'drawer-2'],
        ['qris', 'bank-1'],
      ])(
        'books %s into %s on the session of the named drawer',
        async (payment_method, walletId) => {
          const dto = { payment_method, cash_wallet_id: 'drawer-2' };
          twoDrawers();
          await create(dto);
          await pay(dto);
          expect(
            mockWallets.recordEntry.mock.calls.map((call) => call[1].walletId),
          ).toEqual([walletId, walletId]);
          expect(
            mockWallets.lockOpenSession.mock.calls.map((call) => call[1]),
          ).toEqual(['drawer-2', 'drawer-2']);
        },
      );

      it('refuses a drawer that is not an active one of this outlet', async () => {
        const { created } = twoDrawers();
        await expect(create({ cash_wallet_id: 'drawer-9' })).rejects.toThrow(
          'Laci kasir tidak tersedia',
        );
        expect(created).toHaveLength(0);
      });

      it('takes an unpaid order without a drawer', async () => {
        const { created } = twoDrawers();
        await create({ pay_now: false });
        expect(created).toHaveLength(1);
        expect(mockWallets.lockOpenSession).not.toHaveBeenCalled();
      });
    });

    it('sells without a session when the outlet does not use them', async () => {
      const { created } = setup({ required: false });
      await create();
      expect(created[0].cash_session_id).toBeNull();
      expect(entry().walletId).toBe('drawer-1');
      expect(mockWallets.lockOpenSession).not.toHaveBeenCalled();
    });

    it('a pay-later order joins the session that is open when it is paid', async () => {
      const { updated } = setup({ session: 'session-2' });
      await pay({ payment_method: 'cash' });
      expect(updated[0].cash_session_id).toBe('session-2');
      expect(entry().amount).toBe(10000);
    });

    it('rejects a pay-later cash payment while the drawer is closed', async () => {
      const { updated } = setup({ session: null });
      await expect(pay({ payment_method: 'cash' })).rejects.toThrow(
        'Kasir belum dibuka',
      );
      expect(updated).toHaveLength(0);
    });

    it('takes a non-cash payment while the drawer is closed', async () => {
      const { updated } = setup({ session: null });
      await pay({ payment_method: 'qris' });
      expect(updated[0]).toMatchObject({
        payment_method: 'qris',
        cash_session_id: null,
      });
    });

    it('a concurrent second pay gets 409 and books nothing', async () => {
      const { stock, tx } = setup();
      tx.transactions.updateMany.mockResolvedValue({ count: 0 });
      await expect(pay({ payment_method: 'qris' })).rejects.toThrow(
        ConflictException,
      );
      expect(mockWallets.recordEntry).not.toHaveBeenCalled();
      expect(stock).not.toHaveBeenCalled();
    });

    it('a stock failure aborts the database transaction holding the entry', async () => {
      const { stock } = setup();
      stock.mockRejectedValue(new Error('stock'));
      await expect(create()).rejects.toThrow('stock');
    });

    it('refuses a sale whose stock was taken by another one meanwhile', async () => {
      const { stock } = setup();
      stock.mockResolvedValue({ stock_qty: -1 });
      await expect(create()).rejects.toThrow('Available: 0, Requested: 1');
    });

    it('rejects shift_id from an outdated client', async () => {
      const pipe = new ValidationPipe();
      await expect(
        pipe.transform(
          { payment_method: 'cash', shift_id: 'x' },
          { type: 'body', metatype: PayTransactionDto },
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Access Control', () => {
    const merchantId = 'merchant-1';
    const userId = 'user-1';

    describe('getAllowedOutletIds', () => {
      it('should return all outlets for owner role', async () => {
        mockPrisma.user_roles.findMany.mockResolvedValue([
          {
            user_id: userId,
            outlet_id: 'outlet-1',
            roles: { name: 'owner' },
          },
        ]);
        mockPrisma.outlets.findMany.mockResolvedValue([
          { id: 'outlet-1' },
          { id: 'outlet-2' },
        ]);

        const result = await service.getAllowedOutletIds(userId, merchantId);
        expect(result).toEqual(['outlet-1', 'outlet-2']);
        expect(mockPrisma.outlets.findMany).toHaveBeenCalledWith({
          where: { merchant_id: merchantId },
          select: { id: true },
        });
      });

      it('should return only assigned outlets for cashier role', async () => {
        mockPrisma.user_roles.findMany.mockResolvedValue([
          {
            user_id: userId,
            outlet_id: 'outlet-1',
            roles: { name: 'cashier' },
          },
        ]);

        const result = await service.getAllowedOutletIds(userId, merchantId);
        expect(result).toEqual(['outlet-1']);
      });
    });

    describe('findAll', () => {
      it('should filter by assigned outlets when outlet_id query is not provided', async () => {
        mockPrisma.user_roles.findMany.mockResolvedValue([
          {
            user_id: userId,
            outlet_id: 'outlet-1',
            roles: { name: 'cashier' },
          },
        ]);
        mockPrisma.$transaction.mockResolvedValue([[], 0]);

        await service.findAll(merchantId, userId);

        expect(mockPrisma.transactions.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({
              outlet_id: { in: ['outlet-1'] },
            }),
          }),
        );
      });

      it('should allow querying assigned outlet for non-owner', async () => {
        mockPrisma.user_roles.findMany.mockResolvedValue([
          {
            user_id: userId,
            outlet_id: 'outlet-1',
            roles: { name: 'cashier' },
          },
        ]);
        mockPrisma.outlets.findFirst.mockResolvedValue({
          id: 'outlet-1',
          merchant_id: merchantId,
        });
        mockPrisma.$transaction.mockResolvedValue([[], 0]);

        await service.findAll(merchantId, userId, 'outlet-1');

        expect(mockPrisma.transactions.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({
              outlet_id: 'outlet-1',
            }),
          }),
        );
      });

      it('should throw ForbiddenException when non-owner queries non-assigned outlet', async () => {
        mockPrisma.user_roles.findMany.mockResolvedValue([
          {
            user_id: userId,
            outlet_id: 'outlet-1',
            roles: { name: 'cashier' },
          },
        ]);
        mockPrisma.outlets.findFirst.mockResolvedValue({
          id: 'outlet-2',
          merchant_id: merchantId,
        });

        await expect(
          service.findAll(merchantId, userId, 'outlet-2'),
        ).rejects.toThrow(ForbiddenException);
      });

      it('should include search OR condition when search parameter is provided', async () => {
        mockPrisma.user_roles.findMany.mockResolvedValue([
          {
            user_id: userId,
            outlet_id: 'outlet-1',
            roles: { name: 'owner' },
          },
        ]);
        mockPrisma.outlets.findMany.mockResolvedValue([{ id: 'outlet-1' }]);
        mockPrisma.$transaction.mockResolvedValue([[], 0]);

        await service.findAll(
          merchantId,
          userId,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          'TRX-123',
        );

        expect(mockPrisma.transactions.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({
              OR: [
                { id: { contains: 'TRX-123' } },
                { customer_name_snapshot: { contains: 'TRX-123' } },
              ],
            }),
          }),
        );
        expect(mockPrisma.transactions.count).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({
              OR: [
                { id: { contains: 'TRX-123' } },
                { customer_name_snapshot: { contains: 'TRX-123' } },
              ],
            }),
          }),
        );
      });
    });

    describe('findOne', () => {
      it('should return transaction if it belongs to allowed outlet', async () => {
        mockPrisma.user_roles.findMany.mockResolvedValue([
          {
            user_id: userId,
            outlet_id: 'outlet-1',
            roles: { name: 'cashier' },
          },
        ]);
        mockPrisma.transactions.findFirst.mockResolvedValue({
          id: 'tx-1',
          outlet_id: 'outlet-1',
        });

        const result = await service.findOne('tx-1', merchantId, userId);
        expect(result).toBeDefined();
        expect(mockPrisma.transactions.findFirst).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({
              id: 'tx-1',
              outlet_id: { in: ['outlet-1'] },
            }),
          }),
        );
      });

      it('should throw NotFoundException if transaction does not belong to allowed outlet', async () => {
        mockPrisma.user_roles.findMany.mockResolvedValue([
          {
            user_id: userId,
            outlet_id: 'outlet-1',
            roles: { name: 'cashier' },
          },
        ]);
        mockPrisma.transactions.findFirst.mockResolvedValue(null);

        await expect(
          service.findOne('tx-1', merchantId, userId),
        ).rejects.toThrow(NotFoundException);
      });
    });
  });
});
