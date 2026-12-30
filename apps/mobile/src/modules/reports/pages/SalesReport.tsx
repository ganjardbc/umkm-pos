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
import { Bar } from '../../dashboard/components/Bar';
import { Stat } from '../../dashboard/components/Stat';
import { READ } from '../services/rbac';

type Summary = {
  total_sales: number;
  total_transactions: number;
  avg_daily_sales: number;
  avg_daily_transactions: number;
};
type Day = { report_date: string; total_sales: number; total_transactions: number };
type TopProduct = { product_id: string; product_name: string; total_qty: number; total_revenue: number };

const PERIODS = [
  { days: 0, label: 'Hari ini' },
  { days: 6, label: '7 hari' },
  { days: 30, label: '30 hari' },
];

const shortDate = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString('id-ID', { dateStyle: 'medium' });

// Mirrors the web's /reports/sales.
export default function SalesReport() {
  const { outlet, request } = useAuth();
  const [range, setRange] = useState<{ from: Date; to: Date }>(() => lastDays(30));
  const [data, setData] = useState<{ summary: Summary; daily: Day[]; products: TopProduct[] } | null>(null);
  const [error, setError] = useState('');
  const latest = useRef(0);
  const allowed = !!outlet?.permissions.includes(READ);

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
    try {
      const [summary, daily, products] = await Promise.all([
        request<Summary>(`/reports/summary?${query}`),
        request<Day[]>(`/reports/daily?${query}`),
        request<TopProduct[]>(`/reports/top-products?${query}&limit=10`),
      ]);
      if (id === latest.current) setData({ summary, daily, products });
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

  const maxDaily = data ? Math.max(0, ...data.daily.map((d) => Number(d.total_sales))) : 0;
  const maxProduct = data ? Math.max(0, ...data.products.map((p) => Number(p.total_revenue))) : 0;

  return (
    <Screen title="Laporan Penjualan">
      <FilterChips
        items={PERIODS.map((p) => ({ value: p.days, label: p.label }))}
        selected={selectedPreset}
        onSelect={(d) => setRange(lastDays(d))}
      />
      <DateRangeField title="Periode" value={range} onChange={onRangeChange} allowClear={false} />
      {!!error && <ErrorRetry message={`Gagal memuat laporan. ${error}`} onRetry={load} />}
      {!data && !error && <Loading />}
      {data && (
        <>
          <View style={common.chips}>
            <Stat label="Total Penjualan" value={rupiah(data.summary.total_sales)} color={stats.blue} />
            <Stat label="Total Transaksi" value={data.summary.total_transactions} color={stats.green} />
            <Stat label="Rata-rata Penjualan / Hari" value={rupiah(data.summary.avg_daily_sales)} color={stats.orange} />
            <Stat label="Rata-rata Transaksi / Hari" value={data.summary.avg_daily_transactions.toFixed(1)} color={stats.purple} />
          </View>

          <Card>
            <Text style={common.productName}>Penjualan Harian</Text>
            {!data.daily.length && <EmptyState icon="dashboard" title="Belum ada transaksi pada rentang ini." />}
            {data.daily.map((d) => (
              <Bar
                key={d.report_date}
                label={`${shortDate(d.report_date)} (${d.total_transactions}×)`}
                value={Number(d.total_sales)}
                max={maxDaily}
              />
            ))}
          </Card>

          <Card>
            <Text style={common.productName}>Produk Terlaris</Text>
            {!data.products.length && <EmptyState icon="box" title="Belum ada penjualan produk pada rentang ini." />}
            {data.products.map((p, i) => (
              <Bar
                key={p.product_id || `${p.product_name}-${i}`}
                label={`#${i + 1} ${p.product_name} (${p.total_qty}×)`}
                value={Number(p.total_revenue)}
                max={maxProduct}
              />
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}
