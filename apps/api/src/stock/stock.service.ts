import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { randomUUID } from 'crypto';
import { CreateStockAdjustmentDto } from './dto/create-stock-adjustment.dto';
import { CreateStockOpnameDto } from './dto/create-stock-opname.dto';
import { PaginationDto } from '../common/dto/pagination.dto';
import { lockProducts } from '../common/utils/lock-products';

const INCREASE_REASONS = new Set([
  'restock',
  'correction_plus',
  'opname_adjustment',
]);
const DECREASE_REASONS = new Set([
  'damage',
  'expired',
  'shrinkage',
  'correction_minus',
  'opname_adjustment',
]);

@Injectable()
export class StockService {
  constructor(private prisma: PrismaService) {}

  async findInventory(
    merchantId: string,
    outletId?: string,
    lowStockOnly?: boolean,
    pagination: PaginationDto = new PaginationDto(),
  ) {
    if (outletId) {
      const outlet = await this.prisma.outlets.findFirst({
        where: { id: outletId, merchant_id: merchantId },
      });
      if (!outlet) {
        throw new NotFoundException(`Outlet with ID ${outletId} not found`);
      }
    }

    const { page = 1, limit = 10 } = pagination;
    const skip = pagination.skip;
    const where = {
      merchant_id: merchantId,
      ...(outletId ? { outlet_id: outletId } : {}),
    };

    const include = {
      outlets: { select: { id: true, name: true, slug: true } },
      products: { select: { id: true, name: true, slug: true, price: true } },
    };

    if (lowStockOnly) {
      // Prisma can't compare two columns, so filter in memory before paginating
      const rows = await this.prisma.outlet_product_inventory.findMany({
        where,
        include,
        orderBy: { created_at: 'desc' },
      });
      const low = rows.filter(
        (row) => row.min_stock > 0 && row.stock_qty <= row.min_stock,
      );
      return {
        data: low.slice(skip, skip + limit),
        meta: PaginationDto.calculateMeta(low.length, page, limit),
      };
    }

    const [data, total] = await this.prisma.$transaction([
      this.prisma.outlet_product_inventory.findMany({
        where,
        include,
        orderBy: { created_at: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.outlet_product_inventory.count({ where }),
    ]);

    return {
      data,
      meta: PaginationDto.calculateMeta(total, page, limit),
    };
  }

  /**
   * List all stock_logs for a merchant (via product.merchant_id).
   * Optionally filter by product_id, outlet_id, and search.
   */
  async findLogs(
    merchantId: string,
    productId?: string,
    outletId?: string,
    pagination: PaginationDto = new PaginationDto(),
    search?: string,
  ) {
    // If filtering by product, verify it belongs to this merchant first
    if (productId) {
      const product = await this.prisma.products.findFirst({
        where: { id: productId, merchant_id: merchantId },
      });
      if (!product) {
        throw new NotFoundException(`Product with ID ${productId} not found`);
      }
    }

    if (outletId) {
      const outlet = await this.prisma.outlets.findFirst({
        where: { id: outletId, merchant_id: merchantId },
      });
      if (!outlet) {
        throw new NotFoundException(`Outlet with ID ${outletId} not found`);
      }
    }

    const { page = 1, limit = 10 } = pagination;
    const skip = pagination.skip;
    const where = {
      merchant_id: merchantId,
      ...(productId ? { product_id: productId } : {}),
      ...(outletId ? { outlet_id: outletId } : {}),
      ...(search && {
        OR: [
          { products: { name: { contains: search } } },
          { reason: { contains: search } },
        ],
      }),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.inventory_movements.findMany({
        where,
        include: {
          outlets: {
            select: { id: true, name: true, slug: true },
          },
          products: {
            select: { id: true, name: true, slug: true },
          },
        },
        orderBy: { created_at: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.inventory_movements.count({ where }),
    ]);

    return { data, meta: PaginationDto.calculateMeta(total, page, limit) };
  }

  /**
   * Manual stock adjustment.
   * - Validates product belongs to this merchant.
   * - change_qty must be non-zero.
   * - Prevents stock from going below 0.
   * - Updates outlet-level inventory and writes inventory movements atomically.
   */
  async adjust(
    dto: CreateStockAdjustmentDto,
    merchantId: string,
    userId: string,
  ) {
    if (dto.change_qty === 0) {
      throw new BadRequestException('change_qty must not be 0');
    }
    if (dto.change_qty > 0 && !INCREASE_REASONS.has(dto.reason)) {
      throw new BadRequestException(
        `reason "${dto.reason}" is not valid for positive change_qty`,
      );
    }
    if (dto.change_qty < 0 && !DECREASE_REASONS.has(dto.reason)) {
      throw new BadRequestException(
        `reason "${dto.reason}" is not valid for negative change_qty`,
      );
    }

    // Validate product belongs to this merchant
    const product = await this.prisma.products.findFirst({
      where: { id: dto.product_id, merchant_id: merchantId },
    });

    if (!product) {
      throw new NotFoundException(
        `Product with ID ${dto.product_id} not found`,
      );
    }

    const outlet = await this.prisma.outlets.findFirst({
      where: { id: dto.outlet_id, merchant_id: merchantId },
    });
    if (!outlet) {
      throw new NotFoundException(`Outlet with ID ${dto.outlet_id} not found`);
    }

    if (dto.change_qty > 0) {
      await this.ensureInventory(merchantId, dto.outlet_id, [product], userId);
    }

    return this.prisma.$transaction(async (tx) => {
      await lockProducts(tx, [dto.product_id]);
      const currentStock = await this.lockStock(
        tx,
        dto.outlet_id,
        dto.product_id,
      );
      if (currentStock === null) {
        throw new NotFoundException(
          `Inventory row for outlet ${dto.outlet_id} and product ${dto.product_id} not found`,
        );
      }
      const newStock = currentStock + dto.change_qty;
      if (newStock < 0) {
        throw new BadRequestException(
          `Insufficient stock. Current: ${currentStock}, Change: ${dto.change_qty}. Stock cannot go below 0.`,
        );
      }

      const updatedInventory = await tx.outlet_product_inventory.update({
        where: {
          outlet_id_product_id: {
            outlet_id: dto.outlet_id,
            product_id: dto.product_id,
          },
        },
        data: {
          stock_qty: newStock,
          updated_by: userId,
          updated_at: new Date(),
        },
      });
      const movement = await tx.inventory_movements.create({
        data: {
          merchant_id: merchantId,
          outlet_id: dto.outlet_id,
          product_id: dto.product_id,
          change_qty: dto.change_qty,
          stock_after: newStock,
          reason: dto.reason,
          ref_type: 'manual_adjustment',
          ref_id: null,
          note: dto.note ?? null,
          created_by: userId,
          updated_by: userId,
        },
        include: {
          products: {
            select: { id: true, name: true, slug: true },
          },
          outlets: {
            select: { id: true, name: true, slug: true },
          },
        },
      });

      return {
        outlet_inventory: {
          outlet_id: updatedInventory.outlet_id,
          product_id: updatedInventory.product_id,
          stock_qty: updatedInventory.stock_qty,
        },
        movement,
      };
    });
  }

  /** Current stock, locked until the database transaction ends. Null = no row. */
  private async lockStock(
    tx: Prisma.TransactionClient,
    outletId: string,
    productId: string,
  ) {
    const rows = await tx.$queryRaw<{ stock_qty: number }[]>`
      SELECT stock_qty FROM outlet_product_inventory
      WHERE outlet_id = ${outletId} AND product_id = ${productId} FOR UPDATE`;
    return rows.length ? Number(rows[0].stock_qty) : null;
  }

  /**
   * Adds missing inventory rows at zero, so there is a row to lock. Runs before
   * the transaction: inserting inside it would deadlock with a concurrent one.
   */
  async ensureInventory(
    merchantId: string,
    outletId: string,
    products: { id: string; min_stock: number | null }[],
    userId: string,
  ) {
    const existing = await this.prisma.outlet_product_inventory.findMany({
      where: {
        outlet_id: outletId,
        product_id: { in: products.map((product) => product.id) },
      },
      select: { product_id: true },
    });
    const known = new Set(existing.map((row) => row.product_id));
    // One statement per row: a single insert would hold the locks of earlier
    // rows while waiting for later ones, and deadlock with other stock changes.
    for (const product of products.filter((p) => !known.has(p.id))) {
      await this.prisma.outlet_product_inventory.createMany({
        data: {
          merchant_id: merchantId,
          outlet_id: outletId,
          product_id: product.id,
          stock_qty: 0,
          min_stock: product.min_stock ?? 0,
          is_active: true,
          created_by: userId,
          updated_by: userId,
        },
        skipDuplicates: true,
      });
    }
  }

  /**
   * Stock opname: set the outlet stock of every counted product to what was
   * physically counted. The difference is computed inside the transaction from
   * the stock at that moment, so sales made while counting are not overwritten
   * twice. Uncounted products are untouched. One movement per changed product,
   * all sharing the same ref_id so the session can be traced.
   */
  async opname(dto: CreateStockOpnameDto, merchantId: string, userId: string) {
    const ids = dto.counts.map((c) => c.product_id);
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException('A product appears more than once');
    }

    const outlet = await this.prisma.outlets.findFirst({
      where: { id: dto.outlet_id, merchant_id: merchantId },
    });
    if (!outlet) {
      throw new NotFoundException(`Outlet with ID ${dto.outlet_id} not found`);
    }

    const products = await this.prisma.products.findMany({
      where: { id: { in: ids }, merchant_id: merchantId },
      select: { id: true, name: true, min_stock: true },
    });
    const productById = new Map(products.map((p) => [p.id, p]));
    const unknown = ids.filter((id) => !productById.has(id));
    if (unknown.length > 0) {
      throw new NotFoundException(
        `Product(s) not found: ${unknown.join(', ')}`,
      );
    }

    await this.ensureInventory(
      merchantId,
      dto.outlet_id,
      dto.counts
        .filter((c) => c.counted_qty > 0)
        .map((c) => productById.get(c.product_id)!),
      userId,
    );

    const opnameId = randomUUID();
    // Same lock order as sales, so the two cannot deadlock.
    const counts = [...dto.counts].sort((a, b) =>
      a.product_id < b.product_id ? -1 : 1,
    );
    // shortcut: one query pair per counted product inside a single transaction
    // (<= 500 rows); batch the writes if opname sessions ever get much larger.
    const items = await this.prisma.$transaction(
      async (tx) => {
        await lockProducts(
          tx,
          counts.map((c) => c.product_id),
        );
        const result: Array<{
          product_id: string;
          name: string;
          before: number;
          counted: number;
          diff: number;
        }> = [];
        for (const count of counts) {
          const product = productById.get(count.product_id)!;
          const before =
            (await this.lockStock(tx, dto.outlet_id, count.product_id)) ?? 0;
          const diff = count.counted_qty - before;
          result.push({
            product_id: count.product_id,
            name: product.name,
            before,
            counted: count.counted_qty,
            diff,
          });
          if (diff === 0) continue;

          await tx.outlet_product_inventory.update({
            where: {
              outlet_id_product_id: {
                outlet_id: dto.outlet_id,
                product_id: count.product_id,
              },
            },
            data: {
              stock_qty: count.counted_qty,
              updated_by: userId,
              updated_at: new Date(),
            },
          });
          await tx.inventory_movements.create({
            data: {
              merchant_id: merchantId,
              outlet_id: dto.outlet_id,
              product_id: count.product_id,
              change_qty: diff,
              stock_after: count.counted_qty,
              reason: 'opname_adjustment',
              ref_type: 'stock_opname',
              ref_id: opnameId,
              note: dto.note ?? null,
              created_by: userId,
              updated_by: userId,
            },
          });
        }
        return result.sort(
          (a, b) => ids.indexOf(a.product_id) - ids.indexOf(b.product_id),
        );
      },
      { timeout: 30000 },
    );

    return {
      opname_id: opnameId,
      counted: items.length,
      adjusted: items.filter((i) => i.diff !== 0).length,
      items,
    };
  }
}
