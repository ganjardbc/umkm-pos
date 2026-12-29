import { Redirect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { Card } from '../../../components/Card';
import { DateRangeField } from '../../../components/DateRangeField';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { FilterChips } from '../../../components/FilterChips';
import { Loading } from '../../../components/Loading';
import { Screen } from '../../../components/Screen';
import { useAuth } from '../../../helpers/auth';
import { lastDays, sameDay, ymd, type Range } from '../../../helpers/calendar';
import { rupiah } from '../../../helpers/format';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { common } from '../../../styles/common';
import { stats } from '../../../styles/theme';
import { SHIFT_READ } from '../../shift/services/rbac';
import { Bar } from '../components/Bar';
import { Stat } from '../components/Stat';
import { DASHBOARD_READ, STOCK_READ } from '../services/rbac';

type Report = {
  summary: { total_sales: number; total_transactions: number; avg_daily_sales: number; avg_daily_transactions: number };
  topProducts: { product_id: string; product_name: string; total_qty: number; total_revenue: number }[];
  outletComparison: { outlet_id: string; outlet_name: string; total_revenue: number; total_transactions: number }[];
};
type Day = { report_date: string; total_sales: number; total_transactions: number };
type Today = { sales: number; transactions: number; lowStock: number | null; activeShifts: number | null };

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
      const [report, daily, now, stock, shifts, shiftSetting] = await Promise.all([
        request<Report>(`/reports/dashboard?${query}&limit=10`),
        request<Day[]>(`/reports/daily?${query}`),
        request<Report['summary']>(`/reports/summary?${todayQuery}`),
        // Needs stock.read; without it the card is simply left out.
        outlet.permissions.includes(STOCK_READ)
          ? request<{ meta: { total: number } }>(`/stock/inventory?outlet_id=${outlet.id}&low_stock_only=true&limit=1`).catch(() => null)
          : null,
        outlet.permissions.includes(SHIFT_READ)
          ? request<{ meta: { total: number } }>(`/shifts?outlet_id=${outlet.id}&status=open&limit=1`).catch(() => null)
          : null,
        outlet.permissions.includes(SHIFT_READ)
          ? request<{ shift_required?: boolean }>(`/shifts/outlet/${outlet.id}/setting`).catch(() => null)
          : null,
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
            activeShifts: shiftSetting?.shift_required === false ? null : (shifts?.meta.total ?? null),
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

  const section = (title: string, rows: { key: string; label: string; value: number }[]) => (
    <Card>
      <Text style={common.productName}>{title}</Text>
      {!rows.length && <EmptyState icon="dashboard" title="Belum ada data" />}
      {rows.map(({ key, ...row }) => (
        <Bar key={key} {...row} max={Math.max(...rows.map((r) => r.value))} />
      ))}
    </Card>
  );

  return (
    <Screen title="Dashboard">
      <FilterChips
        items={PERIODS.map((p) => ({ value: p.days, label: p.label }))}
        selected={selectedPreset}
        onSelect={(d) => setRange(lastDays(d))}
      />
      <DateRangeField title="Periode" value={range} onChange={onRangeChange} allowClear={false} />
      {!!error && <ErrorRetry message={error} onRetry={load} />}
      {!data && !error && <Loading />}
      {data && (
        <>
          <View style={common.chips}>
            <Stat label="Penjualan Hari Ini" value={rupiah(data.today.sales)} color={stats.blue} />
            <Stat label="Transaksi Hari Ini" value={data.today.transactions} color={stats.green} />
            {data.today.lowStock !== null && <Stat label="Stok Menipis" value={data.today.lowStock} color={stats.red} />}
            {data.today.activeShifts !== null && <Stat label="Kasir Aktif" value={data.today.activeShifts} color={stats.purple} />}
          </View>
          <Text style={common.productName}>Ringkasan Penjualan</Text>
          <View style={common.chips}>
            <Stat label="Total Penjualan" value={rupiah(data.report.summary.total_sales)} color={stats.blue} />
            <Stat label="Total Transaksi" value={data.report.summary.total_transactions} color={stats.green} />
            <Stat label="Rata-rata Penjualan Harian" value={rupiah(Math.round(data.report.summary.avg_daily_sales))} color={stats.orange} />
            <Stat
              label="Rata-rata Transaksi Harian"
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
