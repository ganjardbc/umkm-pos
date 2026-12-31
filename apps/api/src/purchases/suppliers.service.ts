import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { PaginationDto } from '../common/dto/pagination.dto';
import { businessDayKey } from '../common/utils/business-day';
import { normalizePhone } from '../customers/customers.service';
import { WalletsService } from '../wallets/wallets.service';
import {
  CreateSupplierDto,
  SuppliersQueryDto,
  UpdateSupplierDto,
} from './dto/supplier.dto';
import { readableOutlets } from './purchase-scope';

const DUE_SOON_DAYS = 7;

const FIELDS = {
  id: true,
  name: true,
  phone: true,
  note: true,
  is_active: true,
} as const;

interface PayableRow {
  supplier_id: string | null;
  name: string | null;
  phone: string | null;
  is_active: number | boolean;
  purchase_count: bigint;
  debt: Prisma.Decimal;
  overdue: Prisma.Decimal;
  due_soon: Prisma.Decimal;
  next_due_on: string | null;
}

@Injectable()
export class SuppliersService {
  constructor(
    private prisma: PrismaService,
    private wallets: WalletsService,
  ) {}

  async findAll(merchantId: string, query: SuppliersQueryDto) {
    const { page = 1, limit = 10, search, is_active } = query;
    // Stored as 62812..., typed as 0812...
    const digits = search?.replace(/\D/g, '').replace(/^0/, '');
    const where: Prisma.suppliersWhereInput = {
      merchant_id: merchantId,
      ...(is_active && { is_active: is_active === 'true' }),
      ...(search && {
        OR: [
          { name: { contains: search } },
          ...(digits ? [{ phone: { contains: digits } }] : []),
        ],
      }),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.suppliers.findMany({
        where,
        select: FIELDS,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: query.skip,
        take: limit,
      }),
      this.prisma.suppliers.count({ where }),
    ]);
    return { data, meta: PaginationDto.calculateMeta(total, page, limit) };
  }

  create(merchantId: string, userId: string, dto: CreateSupplierDto) {
    return this.prisma.suppliers.create({
      data: {
        merchant_id: merchantId,
        name: this.cleanName(dto.name),
        phone: normalizePhone(dto.phone),
        note: dto.note?.trim() || null,
        created_by: userId,
        updated_by: userId,
      },
      select: FIELDS,
    });
  }

  async update(
    id: string,
    merchantId: string,
    userId: string,
    dto: UpdateSupplierDto,
  ) {
    const found = await this.prisma.suppliers.findFirst({
      where: { id, merchant_id: merchantId },
      select: { id: true },
    });
    if (!found) throw new NotFoundException('Supplier not found');
    return this.prisma.suppliers.update({
      where: { id },
      data: {
        name: dto.name == null ? undefined : this.cleanName(dto.name),
        phone: dto.phone === undefined ? undefined : normalizePhone(dto.phone),
        note: dto.note === undefined ? undefined : dto.note?.trim() || null,
        is_active: dto.is_active ?? undefined,
        updated_by: userId,
        updated_at: new Date(),
      },
      select: FIELDS,
    });
  }

  /**
   * What is still owed per supplier, at the outlets the user may read. Inactive
   * suppliers stay listed: deactivating one does not settle its debt. The row
   * without a supplier is a cash purchase whose payment was corrected.
   */
  async payables(merchantId: string, userId: string, outletId?: string) {
    const outlets = await readableOutlets(
      this.wallets,
      merchantId,
      userId,
      outletId,
    );
    const today = businessDayKey(new Date());
    const soon = businessDayKey(
      new Date(Date.now() + DUE_SOON_DAYS * 24 * 60 * 60 * 1000),
    );
    const rows =
      outlets !== 'all' && !outlets.length
        ? []
        : await this.prisma.$queryRaw<PayableRow[]>`
      SELECT d.supplier_id, s.name, s.phone, s.is_active,
        COUNT(*) AS purchase_count,
        SUM(d.debt) AS debt,
        SUM(IF(d.due_on < ${today}, d.debt, 0)) AS overdue,
        SUM(IF(d.due_on BETWEEN ${today} AND ${soon}, d.debt, 0)) AS due_soon,
        DATE_FORMAT(MIN(d.due_on), '%Y-%m-%d') AS next_due_on
      FROM (
        SELECT p.supplier_id, p.due_on,
          p.total - COALESCE(SUM(IF(r.id IS NULL, e.amount, 0)), 0) AS debt
        FROM purchases p
        LEFT JOIN purchase_payments pp ON pp.purchase_id = p.id
        LEFT JOIN wallet_entries e ON e.id = pp.wallet_entry_id
        LEFT JOIN wallet_entries r ON r.reverses_entry_id = e.id
        WHERE p.merchant_id = ${merchantId} AND p.cancelled_at IS NULL
          ${outlets === 'all' ? Prisma.empty : Prisma.sql`AND p.outlet_id IN (${Prisma.join(outlets)})`}
        GROUP BY p.id, p.supplier_id, p.due_on, p.total
      ) d
      LEFT JOIN suppliers s ON s.id = d.supplier_id
      WHERE d.debt > 0
      GROUP BY d.supplier_id, s.name, s.phone, s.is_active
      ORDER BY MIN(d.due_on) IS NULL, MIN(d.due_on), s.name`;

    const suppliers = rows.map((row) => ({
      ...row,
      is_active: Boolean(row.is_active),
      purchase_count: Number(row.purchase_count),
      debt: Number(row.debt),
      overdue: Number(row.overdue),
      due_soon: Number(row.due_soon),
    }));
    const sum = (key: 'debt' | 'overdue' | 'due_soon') =>
      Math.round(suppliers.reduce((a, s) => a + s[key], 0) * 100) / 100;
    return {
      total_debt: sum('debt'),
      total_overdue: sum('overdue'),
      total_due_soon: sum('due_soon'),
      suppliers,
    };
  }

  private cleanName(name: string) {
    const clean = name.trim();
    if (!clean) throw new BadRequestException('Name is required');
    return clean;
  }
}
