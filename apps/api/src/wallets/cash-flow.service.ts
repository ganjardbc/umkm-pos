import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { businessDayRange } from '../common/utils/business-day';
import { WalletsService } from './wallets.service';
import { CashFlowDto } from './dto/cash-flow.dto';

export interface FlowRow {
  category: string;
  category_id: string | null;
  category_name: string | null;
  amount: number;
}

const TRANSFER = 'pindah_dana';
const LABELS: Record<string, string> = {
  penjualan: 'Penjualan',
  pendapatan_lain: 'Pendapatan lain',
  modal_masuk: 'Modal dari pemilik',
  refund: 'Pengembalian uang',
  belanja_stok: 'Belanja stok',
  belanja_bahan: 'Belanja bahan baku',
  gaji: 'Gaji',
  sewa: 'Sewa',
  listrik_air: 'Listrik & air',
  operasional: 'Biaya operasional',
  ambil_pribadi: 'Diambil pemilik',
  lainnya: 'Lainnya',
  pindah_dana: 'Pindah dana',
  saldo_awal: 'Saldo awal tercatat',
  penyesuaian_saldo: 'Penyesuaian saldo',
  selisih_kas: 'Selisih kas',
};

const round2 = (n: number) => Math.round(n * 100) / 100;
const total = (rows: FlowRow[]) =>
  round2(rows.reduce((a, r) => a + r.amount, 0));

/** Adds up rows of the same category, leaving out the ones that cancel out. */
const merge = (rows: FlowRow[]) => {
  const byKey = new Map<string, FlowRow>();
  for (const row of rows) {
    const key = `${row.category}|${row.category_id ?? ''}`;
    const found = byKey.get(key);
    if (found) found.amount = round2(found.amount + row.amount);
    else byKey.set(key, { ...row });
  }
  return [...byKey.values()]
    .filter((r) => r.amount !== 0)
    .sort((a, b) => b.amount - a.amount);
};

@Injectable()
export class CashFlowService {
  constructor(
    private prisma: PrismaService,
    private wallets: WalletsService,
  ) {}

  async report(merchantId: string, userId: string, query: CashFlowDto) {
    const { date_from, date_to, outlet_id, wallet_id } = query;
    if (date_from > date_to) {
      throw new BadRequestException('date_from cannot be after date_to');
    }
    // Also enforces which wallets the user may read.
    const readable = await this.wallets.findBalances(
      merchantId,
      userId,
      outlet_id,
      true,
    );
    const wallets = wallet_id
      ? readable.filter((w) => w.id === wallet_id)
      : readable;
    if (wallet_id && !wallets.length) {
      throw new NotFoundException(`Wallet with ID ${wallet_id} not found`);
    }

    const from = businessDayRange(date_from).from;
    const period = {
      merchant_id: merchantId,
      wallet_id: { in: wallets.map((w) => w.id) },
      occurred_at: { gte: from, lt: businessDayRange(date_to).to },
    };
    const sum = (where: object) =>
      this.prisma.wallet_entries.groupBy({
        by: ['wallet_id', 'direction', 'category', 'category_id'],
        where,
        _sum: { amount: true },
      });
    const [before, entries, corrections, categories] = await Promise.all([
      sum({ ...period, occurred_at: { lt: from } }),
      sum({ ...period, reverses_entry_id: null }),
      sum({ ...period, reverses_entry_id: { not: null } }),
      this.prisma.entry_categories.findMany({
        where: { merchant_id: merchantId },
        select: { id: true, name: true },
      }),
    ]);
    const names = new Map(categories.map((c) => [c.id, c.name]));

    // A correction lowers the side it corrects instead of adding to the other.
    const movements = [
      ...entries.map((e) => ({
        ...e,
        side: e.direction,
        amount: Number(e._sum.amount ?? 0),
      })),
      ...corrections.map((e) => ({
        ...e,
        side: e.direction === 'in' ? 'out' : 'in',
        amount: -Number(e._sum.amount ?? 0),
      })),
    ];

    const reports = wallets.map((wallet) => {
      const rows = (side: 'in' | 'out') =>
        merge(
          movements
            .filter((m) => m.wallet_id === wallet.id && m.side === side)
            .map((m) => ({
              category: m.category,
              category_id: m.category_id,
              category_name: names.get(m.category_id ?? '') ?? null,
              amount: m.amount,
            })),
        );
      const opening = round2(
        before
          .filter((b) => b.wallet_id === wallet.id)
          .reduce(
            (a, b) =>
              a + (b.direction === 'in' ? 1 : -1) * Number(b._sum.amount ?? 0),
            0,
          ),
      );
      const incoming = rows('in');
      const outgoing = rows('out');
      return {
        id: wallet.id,
        name: wallet.name,
        type: wallet.type,
        outlet_name: wallet.outlet_name,
        is_active: wallet.is_active,
        opening_balance: opening,
        in: incoming,
        out: outgoing,
        total_in: total(incoming),
        total_out: total(outgoing),
        closing_balance: round2(opening + total(incoming) - total(outgoing)),
      };
    });
    const shown = reports.filter(
      (w) => w.is_active || w.opening_balance || w.in.length || w.out.length,
    );

    // Money moved between wallets is neither income nor spending. It only shows
    // as a net figure when the other side is outside this report.
    const combined = (side: 'in' | 'out') =>
      merge(
        shown.flatMap((w) => w[side]).filter((r) => r.category !== TRANSFER),
      );
    const transfers = (side: 'in' | 'out') =>
      total(
        shown.flatMap((w) => w[side]).filter((r) => r.category === TRANSFER),
      );
    const incoming = combined('in');
    const outgoing = combined('out');
    const sumOf = (pick: (w: (typeof shown)[number]) => number) =>
      round2(shown.reduce((a, w) => a + pick(w), 0));

    return {
      date_from,
      date_to,
      wallets: shown,
      totals: {
        opening_balance: sumOf((w) => w.opening_balance),
        in: incoming,
        out: outgoing,
        total_in: total(incoming),
        total_out: total(outgoing),
        transfer_net: round2(transfers('in') - transfers('out')),
        closing_balance: sumOf((w) => w.closing_balance),
      },
    };
  }

  /** The same report as flat spreadsheet rows. */
  async rows(merchantId: string, userId: string, query: CashFlowDto) {
    const report = await this.report(merchantId, userId, query);
    return report.wallets.flatMap((wallet) => {
      const row = (Jenis: string, Kategori: string, Jumlah: number) => ({
        Wallet: wallet.name,
        Outlet: wallet.outlet_name ?? 'Semua outlet',
        Jenis,
        Kategori,
        Jumlah,
      });
      const label = (r: FlowRow) =>
        r.category_name ?? LABELS[r.category] ?? r.category;
      return [
        row('Saldo awal periode', '', wallet.opening_balance),
        ...wallet.in.map((r) => row('Masuk', label(r), r.amount)),
        ...wallet.out.map((r) => row('Keluar', label(r), r.amount)),
        row('Saldo akhir periode', '', wallet.closing_balance),
      ];
    });
  }
}
