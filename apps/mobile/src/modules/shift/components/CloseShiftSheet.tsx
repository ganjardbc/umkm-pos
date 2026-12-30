import { useEffect, useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';

import { AlertInfo } from '../../../components/AlertInfo';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { Icon } from '../../../components/Icon';
import { Sheet } from '../../../components/Sheet';
import { useAuth } from '../../../helpers/auth';
import { money, rupiah } from '../../../helpers/format';
import { toNumber } from '../../../helpers/number';
import { common } from '../../../styles/common';
import { colors, font, radius, tags } from '../../../styles/theme';
import { READ as TRANSACTION_READ } from '../../transaction/services/rbac';
import { closeSummary, differenceSeverity, show, type Closed } from '../helpers/summary';

const DENOMINATIONS = [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100];

export const shareSummary = (outlet: string, rows: [string, string][]) =>
  Share.share({ message: [`Laporan Tutup Kasir - ${outlet}`, ...rows.map(([l, v]) => `${l}: ${v}`)].join('\n') });

/** Count, close, then show the summary. `onClosed` reloads the page behind. */
export function CloseShiftSheet(props: { shiftId: string; onClosed: () => void; onClose: () => void }) {
  const { outlet, request } = useAuth();
  const [cash, setCash] = useState('');
  const [counts, setCounts] = useState<Record<number, string> | null>(null);
  const [unpaid, setUnpaid] = useState(0);
  const [closedShift, setClosedShift] = useState<Closed | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Same count as the web: unpaid orders among the latest 100. Warns, never blocks.
  useEffect(() => {
    if (!outlet?.permissions.includes(TRANSACTION_READ)) return;
    request<{ data: { payment_method: string }[] }>(`/transactions?outlet_id=${outlet.id}&is_cancelled=false&page=1&limit=100`)
      .then(({ data }) => setUnpaid(data.filter((t) => t.payment_method === 'pending').length))
      .catch(() => {});
  }, []);

  const count = (bill: number, text: string) => {
    const next = { ...counts, [bill]: text.replace(/\D/g, '') };
    setCounts(next);
    setCash(String(DENOMINATIONS.reduce((sum, d) => sum + d * toNumber(next[d] ?? ''), 0)));
  };

  const done = (closed: Closed) => {
    setClosedShift(closed);
    props.onClosed();
  };

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      done(await request<Closed>(`/shifts/${props.shiftId}/close`, { method: 'PATCH', body: { closing_cash: toNumber(cash) } }));
    } catch (e) {
      // The answer can get lost after the close went through.
      const now = await request<Closed & { status: string }>(`/shifts/${props.shiftId}`).catch(() => null);
      if (now?.status === 'closed') done(now);
      else setError(e instanceof Error ? e.message : String(e));
    }
    setBusy(false);
  };

  if (closedShift) {
    const summaryRows = closeSummary(closedShift);
    const totalIn = Number(closedShift.total_cash_in ?? 0);
    const totalOut = Number(closedShift.total_cash_out ?? 0);
    const sales =
      closedShift.expected_cash == null
        ? null
        : money(Number(closedShift.expected_cash) - Number(closedShift.opening_cash ?? 0) - totalIn + totalOut);
    const diff = Number(closedShift.cash_difference ?? 0);
    const severity = differenceSeverity(closedShift.cash_difference) ?? 'secondary';
    const diffPalette = severity === 'danger' ? { bg: '#fef2f2', fg: colors.danger } : tags[severity];
    const diffTitle =
      closedShift.cash_difference == null
        ? 'Selisih Kas'
        : diff === 0
          ? 'Kas Sesuai (Pas)'
          : diff > 0
            ? 'Selisih Lebih'
            : 'Selisih Kurang';
    const diffDisplay =
      closedShift.cash_difference == null
        ? '-'
        : diff === 0
          ? rupiah(0)
          : `${diff > 0 ? '+' : '−'}${rupiah(Math.abs(diff))}`;

    return (
      <Sheet
        title="Ringkasan Tutup Kasir"
        subtitle={outlet?.name}
        onClose={props.onClose}
        footer={
          <View style={styles.footerRow}>
            <Button
              title="Bagikan"
              icon="share"
              variant="outline"
              onPress={() => shareSummary(outlet?.name ?? '', summaryRows)}
              style={styles.flexBtn}
            />
            <Button title="Selesai" onPress={props.onClose} style={styles.flexBtn} />
          </View>
        }
      >
        {/* Hero */}
        <View style={styles.hero}>
          <View style={[styles.heroIcon, { backgroundColor: diffPalette.bg }]}>
            <Icon
              name={diff === 0 ? 'check' : 'warning'}
              size={24}
              color={diffPalette.fg}
            />
          </View>
          <Text style={styles.heroTitle}>Shift Berhasil Ditutup</Text>
          <Text style={styles.heroSubtitle}>
            {diff === 0
              ? 'Kas akhir di laci cocok dengan catatan sistem.'
              : 'Terdapat selisih antara kas akhir dan catatan sistem.'}
          </Text>
        </View>

        {/* Audit Difference Banner */}
        <View style={[styles.diffBanner, { backgroundColor: diffPalette.bg }]}>
          <Text style={[styles.diffLabel, { color: diffPalette.fg }]}>{diffTitle}</Text>
          <Text style={[styles.diffValue, { color: diffPalette.fg }]}>{diffDisplay}</Text>
        </View>

        {/* 2-Column Comparison */}
        <View style={styles.compareRow}>
          <View style={styles.compareCard}>
            <Text style={styles.compareLabel}>Kas Seharusnya</Text>
            <Text adjustsFontSizeToFit numberOfLines={1} style={styles.compareValue}>
              {show(closedShift.expected_cash)}
            </Text>
          </View>
          <View style={styles.compareCard}>
            <Text style={styles.compareLabel}>Kas Akhir</Text>
            <Text adjustsFontSizeToFit numberOfLines={1} style={styles.compareValue}>
              {show(closedShift.closing_cash)}
            </Text>
          </View>
        </View>

        {/* Structured Cashflow Breakdown */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Rincian Arus Kas</Text>
          <Card style={styles.breakdownCard}>
            <View style={styles.breakRow}>
              <Text style={styles.breakKey}>Kas Awal</Text>
              <Text style={styles.breakVal}>{show(closedShift.opening_cash)}</Text>
            </View>
            <View style={styles.breakRow}>
              <Text style={styles.breakKey}>Penjualan Tunai</Text>
              <Text style={styles.breakVal}>{show(sales)}</Text>
            </View>
            <View style={styles.breakRow}>
              <Text style={styles.breakKey}>Kas Masuk</Text>
              <Text style={[styles.breakVal, totalIn > 0 && { color: tags.success.fg }]}>
                {totalIn > 0 ? `+${rupiah(totalIn)}` : rupiah(0)}
              </Text>
            </View>
            <View style={styles.breakRow}>
              <Text style={styles.breakKey}>Kas Keluar</Text>
              <Text style={[styles.breakVal, totalOut > 0 && { color: colors.danger }]}>
                {totalOut > 0 ? `−${rupiah(totalOut)}` : rupiah(0)}
              </Text>
            </View>

            <View style={styles.dashedDivider} />

            <View style={styles.breakRow}>
              <Text style={styles.breakTotalKey}>Kas Seharusnya</Text>
              <Text style={styles.breakTotalVal}>{show(closedShift.expected_cash)}</Text>
            </View>
            <View style={styles.breakRow}>
              <Text style={styles.breakTotalKey}>Kas Akhir</Text>
              <Text style={styles.breakTotalVal}>{show(closedShift.closing_cash)}</Text>
            </View>
          </Card>
        </View>
      </Sheet>
    );
  }

  return (
    <Sheet
      title="Tutup Kasir"
      busy={busy}
      onClose={props.onClose}
      footer={
        <View style={styles.footerRow}>
          <Button title="Batal" variant="secondary" disabled={busy} onPress={props.onClose} style={styles.flexBtn} />
          <Button title="Tutup Kasir" variant="danger" disabled={busy || cash === ''} onPress={save} style={styles.flexBtn} />
        </View>
      }
    >
      {!!unpaid && (
        <AlertInfo
          severity="warn"
          icon="warning"
          description={`Ada ${unpaid} pesanan belum dibayar. Anda tetap bisa menutup kasir.`}
        />
      )}
      <Field label="Kas Akhir" keyboardType="number-pad" onChangeText={(text) => setCash(text.replace(/\D/g, ''))} placeholder="Masukkan nominal (boleh 0)" value={cash ? rupiah(cash) : ''} />
      <Button title={counts ? 'Sembunyikan hitung pecahan' : 'Hitung pecahan uang'} variant="secondary" onPress={() => setCounts(counts ? null : {})} />
      {counts && (
        <View style={common.chips}>
          {DENOMINATIONS.map((bill) => (
            <View key={bill} style={{ width: '47%' }}>
              <Field label={rupiah(bill)} keyboardType="number-pad" maxLength={5} value={counts[bill] ?? ''} onChangeText={(text) => count(bill, text)} />
            </View>
          ))}
        </View>
      )}
      {!!error && <ErrorText>{error}</ErrorText>}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: 6, paddingTop: 4 },
  heroIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  heroTitle: { fontSize: font.title, fontWeight: '800', color: colors.text, textAlign: 'center' },
  heroSubtitle: { fontSize: font.caption, color: colors.muted, textAlign: 'center' },

  diffBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: radius.xl,
  },
  diffLabel: { fontSize: font.body, fontWeight: '700' },
  diffValue: { fontSize: font.title, fontWeight: '800' },

  compareRow: { flexDirection: 'row', gap: 10 },
  compareCard: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.divider,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 4,
  },
  compareLabel: { fontSize: font.caption, color: colors.muted, fontWeight: '600' },
  compareValue: { fontSize: font.lead, fontWeight: '800', color: colors.text },

  section: { gap: 8 },
  sectionTitle: {
    fontSize: font.caption,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    paddingHorizontal: 2,
  },
  breakdownCard: { paddingVertical: 14, paddingHorizontal: 16, gap: 10 },
  breakRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  breakKey: { fontSize: font.label, color: colors.muted },
  breakVal: { fontSize: font.label, fontWeight: '600', color: colors.text },
  dashedDivider: { borderBottomWidth: 1, borderStyle: 'dashed', borderColor: colors.border, marginVertical: 2 },
  breakTotalKey: { fontSize: font.body, fontWeight: '700', color: colors.text },
  breakTotalVal: { fontSize: font.body, fontWeight: '800', color: colors.text },

  footerRow: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
});
