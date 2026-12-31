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
import { dateTime } from '../../../helpers/format';
import { common } from '../../../styles/common';
import { colors, font, radius, tags } from '../../../styles/theme';
import { CashEntries, type CashEntryRow } from '../components/CashEntries';
import { shareSummary } from '../components/CloseSessionSheet';
import type { Session } from '../helpers/drawer';
import { closeSummary, differenceDisplay, differenceLabel, differenceSeverity, show } from '../helpers/summary';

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
    return <Screen title="Detail Sesi Kasir">{error ? <ErrorRetry message={error} onRetry={load} /> : <Loading />}</Screen>;
  }

  const summary = closeSummary(session);
  const figure = Object.fromEntries(summary);
  const open = session.status === 'open';
  const expected = show(open ? (session.expected_cash_live ?? session.expected_cash) : session.expected_cash);
  const expectedLabel = open ? 'Kas Berjalan' : 'Kas Seharusnya';
  const severity = open ? null : differenceSeverity(session.cash_difference);
  const tone = severity ? tags[severity] : tags.secondary;
  const totalIn = Number(session.total_cash_in ?? 0);
  const totalOut = Number(session.total_cash_out ?? 0);

  return (
    <Screen
      title="Detail Sesi Kasir"
      footer={<Button title="Bagikan" variant="outline" onPress={() => shareSummary(session.outlet?.name ?? '', summary)} />}
    >
      <View style={styles.hero}>
        <View style={common.between}>
          <Text style={styles.heroLabel}>{expectedLabel}</Text>
          <Tag label={open ? 'BUKA' : 'TUTUP'} severity={open ? 'success' : 'secondary'} />
        </View>
        <Text adjustsFontSizeToFit numberOfLines={1} style={styles.heroValue}>{expected}</Text>
        <Text style={styles.heroLabel}>
          {[session.outlet?.name, session.wallet?.name, `${session.total_transactions ?? 0} transaksi`].filter(Boolean).join(' · ')}
        </Text>
      </View>

      {!open && (
        <View style={[styles.banner, { backgroundColor: tone.bg }]}>
          <Text style={[styles.bannerLabel, { color: tone.fg }]}>
            {severity ? differenceLabel(session.cash_difference) : 'Tanpa catatan selisih kas'}
          </Text>
          {!!severity && <Text style={[styles.bannerValue, { color: tone.fg }]}>{differenceDisplay(session.cash_difference)}</Text>}
        </View>
      )}
      {session.closed_by_system && (
        <Text style={common.muted}>Ditutup otomatis oleh sistem. Kas akhir tidak dihitung, jadi selisih tidak tersedia.</Text>
      )}

      <Card>
        <Text style={common.bold}>Ringkasan Arus Kas</Text>
        <InfoRow label="Kas Awal" value={figure['Kas Awal']} />
        {!open && <InfoRow label="Penjualan Tunai" value={figure['Penjualan Tunai']} />}
        <InfoRow label="Kas Masuk" value={totalIn > 0 ? `+${figure['Kas Masuk']}` : figure['Kas Masuk']} valueStyle={[common.value, totalIn > 0 && { color: tags.success.fg }]} />
        <InfoRow label="Kas Keluar" value={totalOut > 0 ? `−${figure['Kas Keluar']}` : figure['Kas Keluar']} valueStyle={[common.value, totalOut > 0 && { color: colors.danger }]} />
        <View style={[common.divided, { gap: 8 }]}>
          <InfoRow label={expectedLabel} labelStyle={common.value} value={expected} />
          {!open && <InfoRow label="Kas Akhir" labelStyle={common.value} value={figure['Kas Akhir']} />}
        </View>
      </Card>

      <Card>
        <Text style={common.bold}>Informasi Kasir</Text>
        <InfoRow label="Dibuka oleh" value={session.opened_by?.name ?? '-'} />
        <InfoRow label="Waktu Buka" value={dateTime(session.opened_at)} />
        {!open && (
          <>
            <InfoRow label="Ditutup oleh" value={session.closed_by_system ? 'Sistem' : (session.closed_by?.name ?? '-')} />
            <InfoRow label="Waktu Tutup" value={session.closed_at ? dateTime(session.closed_at) : '-'} />
          </>
        )}
      </Card>

      <CashEntries entries={session.cash_entries} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.primary, borderRadius: 20, padding: 18, gap: 6 },
  heroLabel: { fontSize: font.label, fontWeight: '600', color: 'rgba(255,255,255,0.92)' },
  heroValue: { fontSize: 32, fontWeight: '800', color: colors.white, letterSpacing: -0.5 },
  banner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderRadius: radius.xl, padding: 14 },
  bannerLabel: { fontSize: font.body, fontWeight: '700' },
  bannerValue: { fontSize: font.lead, fontWeight: '800' },
});
