import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { InfoRow } from '../../../components/InfoRow';
import { Loading } from '../../../components/Loading';
import { Screen } from '../../../components/Screen';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import { dateTime } from '../../../helpers/format';
import { common } from '../../../styles/common';
import { CashEntries, type CashEntryRow } from '../components/CashEntries';
import { shareSummary } from '../components/CloseSessionSheet';
import type { Session } from '../helpers/drawer';
import { closeSummary } from '../helpers/summary';

type Detail = Session & { outlet?: { name?: string } | null; cash_entries: CashEntryRow[] };

// Mirrors the web's cash session detail.
export default function SessionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { request } = useAuth();
  const [session, setSession] = useState<Detail | null>(null);
  const [error, setError] = useState('');

  const load = async () => {
    setError('');
    try {
      setSession(await request<Detail>(`/cash-sessions/${id}`));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  if (!session) {
    return <Screen title="Laporan Kasir">{error ? <ErrorRetry message={error} onRetry={load} /> : <Loading />}</Screen>;
  }

  const summary = closeSummary(session);
  const open = session.status === 'open';

  return (
    <Screen
      title="Laporan Kasir"
      footer={<Button title="Bagikan" variant="outline" onPress={() => shareSummary(session.outlet?.name ?? '', summary)} />}
    >
      <Card>
        <Text style={common.bold}>Informasi Kasir</Text>
        <InfoRow label="Outlet" value={session.outlet?.name ?? '-'} />
        <InfoRow label="Laci" value={session.wallet?.name ?? '-'} />
        <InfoRow label="Dibuka oleh" value={session.opened_by?.name ?? '-'} />
        <InfoRow label="Waktu Buka" value={dateTime(session.opened_at)} />
        {!open && (
          <>
            <InfoRow label="Ditutup oleh" value={session.closed_by_system ? 'Sistem' : (session.closed_by?.name ?? '-')} />
            <InfoRow label="Waktu Tutup" value={session.closed_at ? dateTime(session.closed_at) : '-'} />
          </>
        )}
        <InfoRow label="Total Transaksi" value={String(session.total_transactions ?? 0)} />
        <View style={common.between}>
          <Text style={common.muted}>Status</Text>
          <Tag label={open ? 'BUKA' : 'TUTUP'} severity={open ? 'success' : 'secondary'} />
        </View>
        {session.closed_by_system && (
          <ErrorText>Ditutup otomatis oleh sistem. Kas akhir tidak dihitung, jadi selisih tidak tersedia.</ErrorText>
        )}
        <View style={[common.divided, { gap: 8 }]}>
          {/* Cash sales is not on the web's detail page. */}
          {summary.filter(([label]) => label !== 'Penjualan Tunai').map(([label, value]) => (
            <InfoRow key={label} label={label} value={value} />
          ))}
        </View>
      </Card>

      <CashEntries entries={session.cash_entries} />
    </Screen>
  );
}
