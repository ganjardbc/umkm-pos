import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { WalletsService } from '../wallets/wallets.service';
import { PaginationDto } from '../common/dto/pagination.dto';
import { businessDayRange } from '../common/utils/business-day';
import { QueryCashSessionsDto } from './dto/cash-sessions.dto';

// shortcut: becomes cash_session.view_expected when the codes are renamed (A8).
const PERMISSION_VIEW_EXPECTED = 'cash_session.view_expected';

const USER = { select: { id: true, name: true, username: true } };
const SESSION_INCLUDE = {
  outlets: { select: { id: true, name: true, slug: true } },
  wallets: { select: { id: true, name: true, type: true } },
  opener: USER,
  closer: USER,
} satisfies Prisma.cash_sessionsInclude;

type Session = Prisma.cash_sessionsGetPayload<{
  include: typeof SESSION_INCLUDE;
}>;
type Entry = { direction: string; category: string; amount: unknown };

const round2 = (n: number) => Math.round(n * 100) / 100;
const num = (v: unknown) => (v === null ? null : Number(v));

/** Sales are listed apart so an open drawer never reveals its expected cash. */
function totals(entries: Entry[]) {
  const sum = (keep: (e: Entry) => boolean) =>
    round2(entries.filter(keep).reduce((a, e) => a + Number(e.amount), 0));
  return {
    cash_sales: sum((e) => e.category === 'penjualan'),
    cash_in: sum((e) => e.direction === 'in' && e.category !== 'penjualan'),
    cash_out: sum((e) => e.direction === 'out'),
  };
}

function expectedCash(openingCash: unknown, entries: Entry[]) {
  const t = totals(entries);
  return round2(Number(openingCash) + t.cash_sales + t.cash_in - t.cash_out);
}

@Injectable()
export class CashSessionsService {
  constructor(
    private prisma: PrismaService,
    private wallets: WalletsService,
  ) {}

  private async getOutlet(outletId: string, merchantId: string) {
    const outlet = await this.prisma.outlets.findFirst({
      where: { id: outletId, merchant_id: merchantId },
    });
    if (!outlet) {
      throw new NotFoundException(`Outlet with ID ${outletId} not found`);
    }
    return outlet;
  }

  /** The given drawer, or the one the outlet's cash payments go to. */
  private async getDrawerId(
    outletId: string,
    merchantId: string,
    walletId?: string,
  ) {
    const id =
      walletId ??
      (
        await this.prisma.outlet_payment_wallets.findFirst({
          where: { outlet_id: outletId, payment_method: 'cash' },
        })
      )?.wallet_id;
    const drawer =
      id &&
      (await this.prisma.wallets.findFirst({
        where: {
          id,
          merchant_id: merchantId,
          outlet_id: outletId,
          type: 'cash',
          is_active: true,
        },
      }));
    if (!drawer) {
      throw new BadRequestException('Outlet has no usable cash drawer');
    }
    return drawer.id;
  }

  async open(
    outletId: string,
    openingCash: number,
    merchantId: string,
    userId: string,
    walletId?: string,
  ) {
    const outlet = await this.getOutlet(outletId, merchantId);
    if (!outlet.cash_session_required) {
      throw new BadRequestException(
        'Pengaturan buka/tutup kasir outlet ini sedang mati',
      );
    }
    const drawerId = await this.getDrawerId(outletId, merchantId, walletId);

    let sessionId: string;
    try {
      sessionId = await this.prisma.$transaction(async (tx) => {
        // Claim the drawer first: the unique index lets only one request through.
        const session = await tx.cash_sessions.create({
          data: {
            outlet_id: outletId,
            wallet_id: drawerId,
            open_wallet_id: drawerId,
            opened_by: userId,
            opening_cash: openingCash,
          },
        });
        const diff = round2(
          openingCash - (await this.wallets.balance(tx, drawerId)),
        );
        if (diff !== 0) {
          // The first count of a drawer is its starting balance, not a loss or gain.
          const counted =
            (await tx.cash_sessions.count({
              where: { wallet_id: drawerId, id: { not: session.id } },
            })) +
            (await tx.wallet_entries.count({
              where: { wallet_id: drawerId, category: 'saldo_awal' },
            }));
          await this.wallets.recordEntry(tx, {
            merchantId,
            walletId: drawerId,
            outletId,
            userId,
            direction: diff > 0 ? 'in' : 'out',
            amount: Math.abs(diff),
            category: counted ? 'selisih_kas' : 'saldo_awal',
            linkSession: false,
          });
        }
        await tx.cash_session_audit_logs.create({
          data: {
            cash_session_id: session.id,
            action: 'session_opened',
            user_id: userId,
            action_details: { opening_cash: openingCash },
          },
        });
        return session.id;
      });
    } catch (error) {
      if ((error as { code?: string })?.code === 'P2002') {
        throw new ConflictException('Kasir di laci ini sudah dibuka');
      }
      throw error;
    }
    return this.findOne(sessionId, merchantId, userId);
  }

  /** `closingCash` null and no user means the system closed it without counting. */
  async close(
    id: string,
    merchantId: string,
    userId: string | null,
    closingCash: number | null,
  ) {
    // Read outside the transaction so its first read there is the lock below.
    const found = await this.prisma.cash_sessions.findFirst({
      where: { id, outlets: { merchant_id: merchantId } },
    });
    if (!found) {
      throw new NotFoundException(`Cash session with ID ${id} not found`);
    }

    await this.prisma.$transaction(async (tx) => {
      // Same lock path as recordEntry, so no money lands while we are summing.
      const locked = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM cash_sessions WHERE open_wallet_id = ${found.wallet_id} FOR UPDATE`;
      if (locked[0]?.id !== id) {
        throw new BadRequestException('Cash session is already closed');
      }
      const entries = await tx.wallet_entries.findMany({
        where: { cash_session_id: id },
        select: { direction: true, category: true, amount: true },
      });
      const expected = expectedCash(found.opening_cash, entries);
      const difference =
        closingCash === null ? null : round2(closingCash - expected);

      await tx.cash_sessions.update({
        where: { id },
        data: {
          open_wallet_id: null,
          closed_at: new Date(),
          closed_by: userId,
          closed_by_system: userId === null,
          closing_cash: closingCash,
          expected_cash: expected,
          // No counted cash means an unknown difference, never a fake zero.
          cash_difference: difference,
          updated_at: new Date(),
        },
      });
      if (difference) {
        await this.wallets.recordEntry(tx, {
          merchantId,
          walletId: found.wallet_id,
          outletId: found.outlet_id,
          userId: userId ?? undefined,
          direction: difference > 0 ? 'in' : 'out',
          amount: Math.abs(difference),
          category: 'selisih_kas',
          linkSession: false,
        });
      }
      await tx.cash_session_audit_logs.create({
        data: {
          cash_session_id: id,
          action: 'session_closed',
          user_id: userId,
          action_details: { auto_closed: userId === null },
        },
      });
    });
    return this.findOne(id, merchantId, userId ?? undefined);
  }

  private view(session: Session) {
    return {
      id: session.id,
      outlet_id: session.outlet_id,
      outlet: session.outlets,
      wallet: session.wallets,
      status: session.closed_at ? 'closed' : 'open',
      opened_by: session.opener,
      closed_by: session.closer,
      opened_at: session.opened_at,
      closed_at: session.closed_at,
      opening_cash: Number(session.opening_cash),
      closing_cash: num(session.closing_cash),
      expected_cash: num(session.expected_cash),
      cash_difference: num(session.cash_difference),
      closed_by_system: session.closed_by_system,
    };
  }

  private countTransactions(sessionId: string) {
    return this.prisma.transactions.count({
      where: { cash_session_id: sessionId, is_cancelled: false },
    });
  }

  async findOne(id: string, merchantId: string, viewerId?: string) {
    const session = await this.prisma.cash_sessions.findFirst({
      where: { id, outlets: { merchant_id: merchantId } },
      include: SESSION_INCLUDE,
    });
    if (!session) {
      throw new NotFoundException(`Cash session with ID ${id} not found`);
    }
    const entries = await this.prisma.wallet_entries.findMany({
      where: { cash_session_id: id },
      include: {
        users: { select: { name: true } },
        entry_categories: { select: { name: true } },
        reversed_by: { select: { id: true } },
      },
      orderBy: { occurred_at: 'asc' },
    });
    const { cash_in, cash_out } = totals(entries);

    let expectedCashLive: number | null = null;
    if (
      viewerId &&
      !session.closed_at &&
      (await this.canViewExpectedCash(viewerId, session.outlet_id))
    ) {
      expectedCashLive = expectedCash(session.opening_cash, entries);
    }

    return {
      ...this.view(session),
      expected_cash_live: expectedCashLive,
      cash_entries: entries
        .filter((e) => e.category !== 'penjualan')
        .map((e) => ({
          id: e.id,
          type: e.direction,
          amount: Number(e.amount),
          category: e.category,
          category_name: e.entry_categories?.name ?? null,
          is_reversal: Boolean(e.reverses_entry_id),
          is_reversed: Boolean(e.reversed_by),
          note: e.note,
          created_by: e.created_by,
          created_by_name: e.users?.name ?? null,
          created_at: e.occurred_at,
        })),
      total_cash_in: cash_in,
      total_cash_out: cash_out,
      total_transactions: await this.countTransactions(id),
    };
  }

  private async canViewExpectedCash(userId: string, outletId: string) {
    const granted = await this.prisma.role_permissions.count({
      where: {
        permissions: { code: PERMISSION_VIEW_EXPECTED },
        roles: {
          user_roles: { some: { user_id: userId, outlet_id: outletId } },
        },
      },
    });
    return granted > 0;
  }

  /** Active drawers of an outlet and who has them open. No balances. */
  private async listDrawers(outletId: string, merchantId: string) {
    const [drawers, sessions] = await Promise.all([
      this.prisma.wallets.findMany({
        where: {
          merchant_id: merchantId,
          outlet_id: outletId,
          type: 'cash',
          is_active: true,
        },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.cash_sessions.findMany({
        where: { outlet_id: outletId, open_wallet_id: { not: null } },
        select: { open_wallet_id: true, opener: { select: { name: true } } },
      }),
    ]);
    return drawers.map((drawer) => {
      const session = sessions.find((s) => s.open_wallet_id === drawer.id);
      return {
        ...drawer,
        is_open: !!session,
        opened_by_name: session?.opener.name ?? null,
      };
    });
  }

  /**
   * Everything the cashier screen needs in one call. Describes the given
   * drawer, or the main one (where the outlet's cash payments go).
   */
  async getActive(
    outletId: string,
    merchantId: string,
    viewerId: string,
    walletId?: string,
  ) {
    const outlet = await this.getOutlet(outletId, merchantId);
    const result = {
      cash_session_required: outlet.cash_session_required,
      drawers: await this.listDrawers(outletId, merchantId),
      session: null as Awaited<ReturnType<typeof this.findOne>> | null,
      last_closing_cash: null as number | null,
      suggested_opening_cash: null as number | null,
      previous_uncounted: false,
    };
    if (!outlet.cash_session_required) return result;

    const drawerId = await this.getDrawerId(outletId, merchantId, walletId);
    const open = await this.prisma.cash_sessions.findFirst({
      where: { open_wallet_id: drawerId },
    });
    if (open) {
      result.session = await this.findOne(open.id, merchantId, viewerId);
      return result;
    }
    const closed = { wallet_id: drawerId, closed_at: { not: null } };
    const [last, lastCounted] = await Promise.all([
      this.prisma.cash_sessions.findFirst({
        where: closed,
        orderBy: { closed_at: 'desc' },
      }),
      this.prisma.cash_sessions.findFirst({
        where: { ...closed, closing_cash: { not: null } },
        orderBy: { closed_at: 'desc' },
      }),
    ]);
    result.previous_uncounted = last?.closed_by_system ?? false;
    result.last_closing_cash = lastCounted
      ? Number(lastCounted.closing_cash)
      : null;
    // The balance includes money moved after closing. After an uncounted close
    // it is withheld, so the cashier counts instead of accepting a figure.
    if (last && !result.previous_uncounted) {
      result.suggested_opening_cash = await this.wallets.balance(
        this.prisma,
        drawerId,
      );
    }
    return result;
  }

  async findAll(merchantId: string, query: QueryCashSessionsDto) {
    const where: Prisma.cash_sessionsWhereInput = {
      outlet_id: query.outlet_id,
      outlets: { merchant_id: merchantId },
      ...(query.status && {
        closed_at: query.status === 'open' ? null : { not: null },
      }),
      ...((query.start_date || query.end_date) && {
        opened_at: {
          ...(query.start_date && { gte: new Date(query.start_date) }),
          ...(query.end_date && { lte: new Date(query.end_date) }),
        },
      }),
      ...(query.user_id && { opened_by: query.user_id }),
      ...(query.wallet_id && { wallet_id: query.wallet_id }),
      ...(query.search && { opener: { name: { contains: query.search } } }),
    };
    const limit = query.limit || 10;
    const offset = query.skip || 0;
    const [sessions, total] = await Promise.all([
      this.prisma.cash_sessions.findMany({
        where,
        include: SESSION_INCLUDE,
        orderBy: { opened_at: 'desc' },
        skip: offset,
        take: limit,
      }),
      this.prisma.cash_sessions.count({ where }),
    ]);
    const data = await Promise.all(
      sessions.map(async (s) => ({
        ...this.view(s),
        total_transactions: await this.countTransactions(s.id),
      })),
    );
    const page = query.page || Math.floor(offset / limit) + 1;
    return {
      data,
      total,
      meta: PaginationDto.calculateMeta(total, page, limit),
    };
  }

  /**
   * Every session of the outlet opened on `date` (WIB). Blind count: sales and
   * expected cash only for closed sessions, and totals only sum closed ones.
   */
  async getDailyReport(outletId: string, merchantId: string, date: string) {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date ?? '') ||
      Number.isNaN(Date.parse(date))
    ) {
      throw new BadRequestException('date must be YYYY-MM-DD');
    }
    const outlet = await this.getOutlet(outletId, merchantId);
    const { from, to } = businessDayRange(date);
    const sessions = await this.prisma.cash_sessions.findMany({
      where: { outlet_id: outletId, opened_at: { gte: from, lt: to } },
      include: SESSION_INCLUDE,
      orderBy: { opened_at: 'asc' },
    });
    const rows = await Promise.all(
      sessions.map(async (session) => {
        const t = totals(
          await this.prisma.wallet_entries.findMany({
            where: { cash_session_id: session.id },
            select: { direction: true, category: true, amount: true },
          }),
        );
        const view = this.view(session);
        return {
          ...view,
          cash_in: t.cash_in,
          cash_out: t.cash_out,
          cash_sales: view.status === 'closed' ? t.cash_sales : null,
          transactions: await this.countTransactions(session.id),
        };
      }),
    );
    const closed = rows.filter((r) => r.status === 'closed');
    const total = (f: (r: (typeof rows)[number]) => number | null) =>
      round2(closed.reduce((a, r) => a + (f(r) ?? 0), 0));
    return {
      outlet: { id: outlet.id, name: outlet.name },
      date,
      open_sessions: rows.length - closed.length,
      totals: {
        opening_cash: total((r) => r.opening_cash),
        cash_sales: total((r) => r.cash_sales),
        cash_in: total((r) => r.cash_in),
        cash_out: total((r) => r.cash_out),
        // Only counted sessions, so it compares with closing_cash.
        expected_cash: total((r) => (r.closed_by_system ? 0 : r.expected_cash)),
        closing_cash: total((r) => r.closing_cash),
        cash_difference: total((r) => r.cash_difference),
        transactions: rows.reduce((a, r) => a + r.transactions, 0),
      },
      sessions: rows,
    };
  }

  async getAuditLog(
    id: string,
    merchantId: string,
    limit: number,
    offset: number,
  ) {
    const found = await this.prisma.cash_sessions.count({
      where: { id, outlets: { merchant_id: merchantId } },
    });
    if (!found) {
      throw new NotFoundException(`Cash session with ID ${id} not found`);
    }
    const where = { cash_session_id: id };
    const [logs, total] = await Promise.all([
      this.prisma.cash_session_audit_logs.findMany({
        where,
        include: { users: USER },
        orderBy: { created_at: 'asc' },
        skip: offset,
        take: limit,
      }),
      this.prisma.cash_session_audit_logs.count({ where }),
    ]);
    return {
      data: logs.map(({ users, ...log }) => ({
        ...log,
        user_name: users?.name ?? null,
      })),
      total,
      limit,
      offset,
    };
  }
}
