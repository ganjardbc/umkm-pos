import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { InfoRow } from '../../../components/InfoRow';
import { Loading } from '../../../components/Loading';
import { Screen } from '../../../components/Screen';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';
import { colors, radius } from '../../../styles/theme';
import { rupiah } from '../../cashier/helpers/cart';
import { Bar } from '../../dashboard/components/Bar';
import { CashEntries, type CashEntryRow } from '../components/CashEntries';
import { shareSummary } from '../components/CloseShiftSheet';
import { closeSummary, duration, show, type Closed } from '../helpers/summary';

type Detail = Closed & {
  status: string;
  outlet?: { name?: string } | null;
  shift_owner?: { name?: string } | null;
  created_at: string;
  start_time: string;
  end_time?: string | null;
  closed_by_system?: boolean;
  participants: { user_id: string; user_name: string; is_owner: boolean }[];
  participant_count?: number;
  total_transactions?: number;
  cash_entries: CashEntryRow[];
};
type Metric = {
  user_id: string;
  user_name: string;
  is_owner: boolean;
  transaction_count: number;
  total_amount: number;
  average_transaction_amount: number;
  participation_duration_minutes: number;
  participant_added_at: string;
};

const dateTime = (value: string) => new Date(value).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });
const time = (value?: string | null) => (value ? new Date(value).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-');

// Mirrors the web's /shift/detail/:id.
export default function ShiftDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { request } = useAuth();
  const [shift, setShift] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  const [metrics, setMetrics] = useState<Metric[] | null>(null);
  const [metricsError, setMetricsError] = useState('');

  const loadMetrics = async (detail: Detail) => {
    setMetricsError('');
    setMetrics(null);
    const found = await Promise.all(
      detail.participants.map((p) =>
        request<Metric>(`/shifts/${id}/participants/${p.user_id}/metrics`)
          .then((m) => ({ ...m, is_owner: p.is_owner }))
          .catch(() => null),
      ),
    );
    setMetrics(found.filter((m) => m !== null));
    if (found.includes(null)) setMetricsError('Sebagian metrik gagal dimuat.');
  };

  const load = async () => {
    setError('');
    try {
      const detail = await request<Detail>(`/shifts/${id}`);
      setShift(detail);
      loadMetrics(detail);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  if (!shift) {
    return <Screen title="Laporan Kasir">{error ? <ErrorRetry message={error} onRetry={load} /> : <Loading />}</Screen>;
  }

  const summary = closeSummary(shift);
  const top = (pick: (m: Metric) => number) => Math.max(0, ...(metrics ?? []).map(pick));

  return (
    <Screen
      title="Laporan Kasir"
      footer={<Button title="Bagikan" variant="outline" onPress={() => shareSummary(shift.outlet?.name ?? '', summary)} />}
    >
      <Card>
        <Text style={common.bold}>Informasi Kasir</Text>
        <InfoRow label="Outlet" value={shift.outlet?.name ?? '-'} />
        <InfoRow label="Penanggung Jawab" value={shift.shift_owner?.name ?? '-'} />
        <InfoRow label="Waktu Dibuat" value={dateTime(shift.created_at)} />
        <View style={common.between}>
          <Text style={common.muted}>Status</Text>
          <Tag label={shift.status === 'open' ? 'BUKA' : 'TUTUP'} severity={shift.status === 'open' ? 'success' : 'secondary'} />
        </View>
        <View style={[common.divided, styles.stats]}>
          {[
            ['Kasir Bertugas', String(shift.participant_count ?? shift.participants.length)],
            ['Total Transaksi', String(shift.total_transactions ?? 0)],
            ['Waktu Kasir Buka', `${time(shift.start_time)} - ${time(shift.end_time)}`],
          ].map(([label, value]) => (
            <View key={label} style={styles.stat}>
              <Text style={common.bold}>{value}</Text>
              <Text style={common.muted}>{label}</Text>
            </View>
          ))}
        </View>
        {shift.closed_by_system && (
          <Text style={common.error}>Ditutup otomatis oleh sistem. Kas akhir tidak dihitung, jadi selisih tidak tersedia.</Text>
        )}
        <View style={[common.divided, { gap: 8 }]}>
          {/* Cash sales is not on the web's detail page. */}
          {summary.filter(([label]) => label !== 'Penjualan Tunai').map(([label, value]) => (
            <InfoRow key={label} label={label} value={value} />
          ))}
        </View>
      </Card>

      <CashEntries entries={shift.cash_entries} />

      <Card>
        <Text style={common.bold}>Metrik Performa</Text>
        {!!metricsError && <ErrorRetry message={metricsError} onRetry={() => loadMetrics(shift)} />}
        {!metrics ? (
          <Loading />
        ) : !metrics.length ? (
          <Text style={common.muted}>Belum ada data metrik</Text>
        ) : (
          <>
            <Text style={common.value}>Transaksi per Kasir</Text>
            {metrics.map((m) => (
              <Bar key={m.user_id} label={m.user_name} value={m.transaction_count} text={`${m.transaction_count}x`} max={top((x) => x.transaction_count)} />
            ))}
            <Text style={common.value}>Pendapatan per Kasir</Text>
            {metrics.map((m) => (
              <Bar key={m.user_id} label={m.user_name} value={m.total_amount} max={top((x) => x.total_amount)} />
            ))}
          </>
        )}
      </Card>

      {!!metrics?.length && <Text style={common.bold}>Detail Kasir</Text>}
      {metrics?.map((m, i) => (
        <Card key={m.user_id}>
          <View style={common.between}>
            <Text style={[common.productName, { flex: 1 }]}>#{i + 1} {m.user_name}</Text>
            {m.is_owner && <Tag label="Penanggung Jawab" severity="info" />}
          </View>
          <View style={[common.divided, { gap: 8 }]}>
            <InfoRow label="Transaksi" value={`${m.transaction_count}x`} />
            <InfoRow label="Total Pendapatan" value={show(m.total_amount)} />
            <InfoRow label="Rata-rata" value={rupiah(Math.round(m.average_transaction_amount))} />
            <InfoRow label="Durasi" value={duration(m.participant_added_at, new Date(m.participant_added_at).getTime() + m.participation_duration_minutes * 60000)} />
            <InfoRow label="Waktu Ditambahkan" value={dateTime(m.participant_added_at)} />
          </View>
        </Card>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  // Two counts side by side; the time range takes its own row so it never wraps.
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: { flexGrow: 1, flexBasis: '40%', alignItems: 'center', gap: 2, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.imageBg },
});
