import { Redirect, router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, Share, Text, View } from 'react-native';

import { AlertInfo } from '../../../components/AlertInfo';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { DateField } from '../../../components/DateField';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { InfoRow } from '../../../components/InfoRow';
import { Loading } from '../../../components/Loading';
import { Screen } from '../../../components/Screen';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import { startOfDay, ymd } from '../../../helpers/calendar';
import { time } from '../../../helpers/format';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { common } from '../../../styles/common';
import { stats } from '../../../styles/theme';
import { Stat } from '../../dashboard/components/Stat';
import { differenceSeverity, show, type Money } from '../../cash-session/helpers/summary';
import { CASH_SESSION_READ } from '../../cash-session/services/rbac';
import { dailyCashTotals, formatDailyCashShare, type DailyCashTotals } from '../helpers/cash-daily';

type SessionRow = {
  id: string;
  status: string;
  opened_at: string;
  closed_at?: string | null;
  closed_by_system?: boolean;
  opened_by?: { name?: string } | null;
  wallet?: { name?: string } | null;
  opening_cash?: Money;
  cash_sales?: Money;
  cash_in?: Money;
  cash_out?: Money;
  closing_cash?: Money;
  cash_difference?: Money;
};

type DailyReport = {
  date: string;
  open_sessions?: number;
  totals?: DailyCashTotals;
  sessions: SessionRow[];
};

const STAT_COLORS = [
  stats.blue,
  stats.green,
  stats.blue,
  stats.orange,
  stats.purple,
  stats.green,
  stats.red,
  stats.purple,
];

// Mirrors the web's daily cashier report.
export default function CashDailyReport() {
  const { outlet, request } = useAuth();
  const [date, setDate] = useState<Date>(() => startOfDay(new Date()));
  const [report, setReport] = useState<DailyReport | null>(null);
  const [error, setError] = useState('');
  const latest = useRef(0);
  const allowed = !!outlet?.permissions.includes(CASH_SESSION_READ);

  const load = async () => {
    if (!allowed || !outlet) return;
    const id = ++latest.current;
    setError('');
    setReport(null);
    try {
      const data = await request<DailyReport>(`/cash-sessions/outlet/${outlet.id}/daily-report?date=${ymd(date)}`);
      if (id === latest.current) setReport(data);
    } catch (e) {
      if (id === latest.current) setError(e instanceof Error ? e.message : String(e));
    }
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, [outlet?.id, ymd(date)]),
  );

  if (!allowed) return <Redirect href="/" />;

  const totals = dailyCashTotals(report?.totals);
  const share = () => {
    if (!report) return;
    Share.share({
      title: 'Laporan Harian Kasir',
      message: formatDailyCashShare(outlet?.name ?? '', report.date ?? ymd(date), totals),
    }).catch(() => {});
  };

  return (
    <Screen
      title="Laporan Kasir Harian"
      footer={report && report.sessions.length > 0 ? <Button title="Bagikan" variant="outline" onPress={share} /> : undefined}
    >
      <DateField title="Tanggal" value={date} onChange={setDate} />
      {!!error && <ErrorRetry message={`Gagal memuat laporan. ${error}`} onRetry={load} />}
      {!report && !error && <Loading />}
      {report && !report.sessions.length && (
        <EmptyState icon="clock" title="Tidak ada kasir yang dibuka pada tanggal ini." />
      )}
      {report && report.sessions.length > 0 && (
        <>
          {!!report.open_sessions && (
            <AlertInfo
              severity="info"
              icon="lock"
              description={`${report.open_sessions} kasir masih buka. Kas seharusnya dan penjualan tunainya baru muncul setelah ditutup, dan belum masuk total.`}
            />
          )}

          <View style={common.chips}>
            {totals.map(([label, value], i) => (
              <Stat key={label} label={label} value={value} color={STAT_COLORS[i] ?? stats.blue} />
            ))}
          </View>

          <Text style={common.bold}>Per Kasir Dibuka</Text>
          {report.sessions.map((s) => {
            const severity = differenceSeverity(s.cash_difference);
            const closed = s.status !== 'open';
            const statusLabel = s.status === 'open' ? 'Buka' : s.closed_by_system ? 'Ditutup otomatis' : 'Tutup';
            return (
              <Pressable key={s.id} accessibilityRole="button" disabled={!closed} onPress={() => router.push(`/cash-session/${s.id}`)}>
                <Card>
                  <View style={common.between}>
                    <View style={{ flex: 1 }}>
                      <Text style={common.productName}>{time(s.opened_at)} - {time(s.closed_at)}</Text>
                      <Text style={common.muted}>{s.opened_by?.name ?? '-'}{s.wallet?.name ? ` · ${s.wallet.name}` : ''}</Text>
                    </View>
                    <Tag label={statusLabel} severity={closed ? 'secondary' : 'success'} />
                  </View>
                  <View style={[common.divided, { gap: 8 }]}>
                    <InfoRow label="Kas Awal" value={show(s.opening_cash)} />
                    <InfoRow label="Penjualan Tunai" value={show(s.cash_sales)} />
                    <InfoRow label="Kas Masuk" value={show(s.cash_in)} />
                    <InfoRow label="Kas Keluar" value={show(s.cash_out)} />
                    <InfoRow label="Kas Akhir" value={s.closed_by_system ? 'Tidak dihitung' : show(s.closing_cash)} />
                    <View style={common.between}>
                      <Text style={common.muted}>Selisih</Text>
                      {severity ? <Tag label={show(s.cash_difference)} severity={severity} /> : <Text style={common.muted}>-</Text>}
                    </View>
                  </View>
                </Card>
              </Pressable>
            );
          })}
        </>
      )}
    </Screen>
  );
}
