import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ErrorText } from '../../../components/ErrorText';
import { dateTime, time } from '../../../helpers/format';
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
import { CashEntries, type CashEntryRow } from '../components/CashEntries';
import { shareSummary } from '../components/CloseShiftSheet';
import { closeSummary, type Closed } from '../helpers/summary';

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
// The web's /shift/detail/:id without the per-cashier metrics.
export default function ShiftDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { request } = useAuth();
  const [shift, setShift] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  const load = async () => {
    setError('');
    try {
      const detail = await request<Detail>(`/shifts/${id}`);
      setShift(detail);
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
          <ErrorText>Ditutup otomatis oleh sistem. Kas akhir tidak dihitung, jadi selisih tidak tersedia.</ErrorText>
        )}
        <View style={[common.divided, { gap: 8 }]}>
          {/* Cash sales is not on the web's detail page. */}
          {summary.filter(([label]) => label !== 'Penjualan Tunai').map(([label, value]) => (
            <InfoRow key={label} label={label} value={value} />
          ))}
        </View>
      </Card>

      <CashEntries entries={shift.cash_entries} />

    </Screen>
  );
}

const styles = StyleSheet.create({
  // Two counts side by side; the time range takes its own row so it never wraps.
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: { flexGrow: 1, flexBasis: '40%', alignItems: 'center', gap: 2, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.divider, backgroundColor: colors.imageBg },
});
