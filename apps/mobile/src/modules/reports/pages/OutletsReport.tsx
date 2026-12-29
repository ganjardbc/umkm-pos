import { Redirect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Text } from 'react-native';

import { Card } from '../../../components/Card';
import { DateRangeField } from '../../../components/DateRangeField';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { FilterChips } from '../../../components/FilterChips';
import { Loading } from '../../../components/Loading';
import { Screen } from '../../../components/Screen';
import { useAuth } from '../../../helpers/auth';
import { lastDays, sameDay, ymd, type Range } from '../../../helpers/calendar';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { common } from '../../../styles/common';
import { Bar } from '../../dashboard/components/Bar';
import { READ } from '../services/rbac';

type OutletRow = {
  outlet_id: string;
  outlet_name: string;
  total_revenue: number;
  total_transactions: number;
};

const PERIODS = [
  { days: 0, label: 'Hari ini' },
  { days: 6, label: '7 hari' },
  { days: 30, label: '30 hari' },
];

// Mirrors the web's /reports/outlets.
export default function OutletsReport() {
  const { outlet, request } = useAuth();
  const [range, setRange] = useState<{ from: Date; to: Date }>(() => lastDays(30));
  const [rows, setRows] = useState<OutletRow[] | null>(null);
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
    setRows(null);
    const query = `date_from=${ymd(range.from)}&date_to=${ymd(range.to)}&outlet_id=${outlet.id}`;
    try {
      const data = await request<OutletRow[]>(`/reports/outlet-comparison?${query}`);
      if (id === latest.current) setRows(data);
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

  const maxRevenue = rows ? Math.max(0, ...rows.map((r) => Number(r.total_revenue))) : 0;

  return (
    <Screen title="Laporan Outlet">
      <FilterChips
        items={PERIODS.map((p) => ({ value: p.days, label: p.label }))}
        selected={selectedPreset}
        onSelect={(d) => setRange(lastDays(d))}
      />
      <DateRangeField title="Periode" value={range} onChange={onRangeChange} allowClear={false} />
      {!!error && <ErrorRetry message={`Gagal memuat laporan. ${error}`} onRetry={load} />}
      {!rows && !error && <Loading />}
      {rows && (
        <Card>
          <Text style={common.productName}>Perbandingan Outlet</Text>
          {!rows.length && <EmptyState icon="sitemap" title="Belum ada transaksi pada rentang ini." />}
          {rows.map((o) => (
            <Bar
              key={o.outlet_id}
              label={`${o.outlet_name} (${o.total_transactions}×)`}
              value={Number(o.total_revenue)}
              max={maxRevenue}
            />
          ))}
        </Card>
      )}
    </Screen>
  );
}
