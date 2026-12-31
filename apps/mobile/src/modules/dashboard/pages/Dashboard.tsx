import { Redirect, router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '../../../components/Card';
import { DateRangeField } from '../../../components/DateRangeField';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { FilterChips } from '../../../components/FilterChips';
import { Icon } from '../../../components/Icon';
import { Loading } from '../../../components/Loading';
import { Screen } from '../../../components/Screen';
import { useAuth } from '../../../helpers/auth';
import { lastDays, sameDay, ymd, type Range } from '../../../helpers/calendar';
import { rupiah } from '../../../helpers/format';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { common } from '../../../styles/common';
import { colors, font, radius, stats, tags } from '../../../styles/theme';
import { loadDrawer } from '../../cash-session/services/api';
import { CASH_SESSION_READ } from '../../cash-session/services/rbac';
import { Bar } from '../components/Bar';
import { Stat } from '../components/Stat';
import { DASHBOARD_READ, STOCK_READ } from '../services/rbac';

type Report = {
  summary: { total_sales: number; total_transactions: number; avg_daily_sales: number; avg_daily_transactions: number };
  topProducts: { product_id: string; product_name: string; total_qty: number; total_revenue: number }[];
  outletComparison: { outlet_id: string; outlet_name: string; total_revenue: number; total_transactions: number }[];
};
type Day = { report_date: string; total_sales: number; total_transactions: number };
type Today = { sales: number; transactions: number; lowStock: number | null; openDrawers: number | null };

const PERIODS = [
  { days: 0, label: 'Hari ini' },
  { days: 6, label: '7 hari' },
  { days: 30, label: '30 hari' },
];

const shortDate = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('id-ID', { dateStyle: 'medium' });

export default function Dashboard() {
  const { outlet, request } = useAuth();
  const [range, setRange] = useState<{ from: Date; to: Date }>(() => lastDays(30));
  const [data, setData] = useState<{ report: Report; daily: Day[]; today: Today } | null>(null);
  const [error, setError] = useState('');
  const latest = useRef(0);
  const allowed = !!outlet?.permissions.includes(DASHBOARD_READ);

  const selectedPreset = PERIODS.find((p) => {
    const preset = lastDays(p.days);
    return sameDay(range.from, preset.from) && sameDay(range.to, preset.to);
  })?.days ?? -1;

  const load = async () => {
    if (!allowed || !outlet) return;
    const id = ++latest.current;
    setError('');
    setData(null);
    const query = `date_from=${ymd(range.from)}&date_to=${ymd(range.to)}&outlet_id=${outlet.id}`;
    const todayStr = ymd(new Date());
    const todayQuery = `date_from=${todayStr}&date_to=${todayStr}&outlet_id=${outlet.id}`;
    try {
      const [report, daily, now, stock, sessions, drawer] = await Promise.all([
        request<Report>(`/reports/dashboard?${query}&limit=10`),
        request<Day[]>(`/reports/daily?${query}`),
        request<Report['summary']>(`/reports/summary?${todayQuery}`),
        // Needs stock.read; without it the badge is simply left out.
        outlet.permissions.includes(STOCK_READ)
          ? request<{ meta: { total: number } }>(`/stock/inventory?outlet_id=${outlet.id}&low_stock_only=true&limit=1`).catch(() => null)
          : null,
        outlet.permissions.includes(CASH_SESSION_READ)
          ? request<{ meta: { total: number } }>(`/cash-sessions?outlet_id=${outlet.id}&status=open&limit=1`).catch(() => null)
          : null,
        outlet.permissions.includes(CASH_SESSION_READ) ? loadDrawer(request, outlet.id).catch(() => null) : null,
      ]);
      // A slower answer for an earlier period or outlet must not win.
      if (id === latest.current) {
        setData({
          report,
          daily,
          today: {
            sales: now.total_sales,
            transactions: now.total_transactions,
            lowStock: stock?.meta.total ?? null,
            openDrawers: drawer?.required === false ? null : (sessions?.meta.total ?? null),
          },
        });
      }
    } catch (e) {
      if (id === latest.current) setError(e instanceof Error ? e.message : String(e));
    }
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, [outlet?.id, ymd(range.from), ymd(range.to)]),
  );

  if (!allowed) return <Redirect href="/" />;

  const onRangeChange = (next: Range) => {
    if (next.from) setRange({ from: next.from, to: next.to ?? next.from });
  };

  const section = (title: string, rows: { key: string; label: string; value: number }[]) => {
    const max = Math.max(0, ...rows.map((r) => r.value));
    return (
      <Card style={styles.sectionCard}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>
        {!rows.length && <EmptyState icon="dashboard" title="Belum ada data" />}
        {rows.map(({ key, ...row }) => (
          <Bar key={key} {...row} max={max} />
        ))}
      </Card>
    );
  };

  return (
    <Screen title="Dashboard">
      {!!error && <ErrorRetry message={error} onRetry={load} />}
      {!data && !error && <Loading />}
      {data && (
        <>
          {/* Today's Hero Card */}
          <View style={styles.hero}>
            <View style={[styles.ring, { width: 150, height: 150, top: -60, right: -35 }]} />
            <View style={[styles.ring, { width: 96, height: 96, bottom: -48, right: 64 }]} />
            <Text style={styles.heroLabel}>Penjualan hari ini · {outlet?.name}</Text>
            <Text adjustsFontSizeToFit numberOfLines={1} style={styles.heroValue}>
              {rupiah(data.today.sales)}
            </Text>
            <View style={styles.pills}>
              <View style={[styles.pill, styles.glass]}>
                <Icon name="cart" size={12} color={colors.white} />
                <Text style={styles.pillText}>{data.today.transactions} transaksi</Text>
              </View>
              {data.today.openDrawers !== null && (
                <View style={[styles.pill, styles.glass]}>
                  <Icon name="clock" size={12} color={colors.white} />
                  <Text style={styles.pillText}>{data.today.openDrawers} laci buka</Text>
                </View>
              )}
              {data.today.lowStock !== null && data.today.lowStock > 0 && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push('/products')}
                  style={[styles.pill, styles.lowPill]}
                >
                  <Icon name="warning" size={12} color={tags.danger.fg} />
                  <Text style={[styles.pillText, { color: tags.danger.fg }]}>{data.today.lowStock} stok menipis</Text>
                  <Icon name="chevronRight" size={10} color={tags.danger.fg} />
                </Pressable>
              )}
            </View>
          </View>

          {/* Period Filter */}
          <View style={{ gap: 8 }}>
            <FilterChips
              items={PERIODS.map((p) => ({ value: p.days, label: p.label }))}
              selected={selectedPreset}
              onSelect={(d) => setRange(lastDays(d))}
            />
            <DateRangeField title="Periode" value={range} onChange={onRangeChange} allowClear={false} />
          </View>

          {/* Sales Summary */}
          <Text accessibilityRole="header" style={styles.sectionTitle}>Ringkasan Penjualan</Text>
          <View style={common.chips}>
            <Stat label="Total Penjualan" value={rupiah(data.report.summary.total_sales)} color={stats.blue} />
            <Stat label="Total Transaksi" value={data.report.summary.total_transactions} color={stats.green} />
            <Stat label="Rata-rata / Hari" value={rupiah(Math.round(data.report.summary.avg_daily_sales))} color={stats.orange} />
            <Stat
              label="Transaksi / Hari"
              value={data.report.summary.avg_daily_transactions.toLocaleString('id-ID', { maximumFractionDigits: 1 })}
              color={stats.purple}
            />
          </View>

          {section(
            'Tren Penjualan Harian',
            data.daily.map((d) => ({
              key: d.report_date,
              label: `${shortDate(d.report_date)} (${d.total_transactions}×)`,
              value: Number(d.total_sales),
            })),
          )}
          {section(
            'Produk Terlaris',
            data.report.topProducts.slice(0, 10).map((p) => ({
              key: p.product_id || p.product_name,
              label: `${p.product_name} (${p.total_qty}×)`,
              value: Number(p.total_revenue),
            })),
          )}
          {section(
            'Perbandingan Outlet',
            data.report.outletComparison.map((o) => ({
              key: o.outlet_id,
              label: `${o.outlet_name} (${o.total_transactions}×)`,
              value: Number(o.total_revenue),
            })),
          )}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: colors.primary,
    borderRadius: 20,
    padding: 18,
    gap: 6,
    overflow: 'hidden',
    shadowColor: colors.primary,
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  ring: { position: 'absolute', borderRadius: radius.full, backgroundColor: 'rgba(255,255,255,0.14)' },
  heroLabel: { fontSize: font.label, fontWeight: '600', color: 'rgba(255,255,255,0.92)' },
  heroValue: { fontSize: 32, fontWeight: '800', color: colors.white, letterSpacing: -0.5 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5, paddingHorizontal: 10, borderRadius: radius.full },
  glass: { backgroundColor: 'rgba(255,255,255,0.2)' },
  lowPill: { backgroundColor: colors.white },
  pillText: { fontSize: font.caption, fontWeight: '600', color: colors.white },

  sectionCard: { paddingVertical: 14, paddingHorizontal: 14, gap: 12 },
  sectionTitle: {
    fontSize: font.caption,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
});
