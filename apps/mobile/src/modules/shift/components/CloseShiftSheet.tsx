import { useEffect, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';

import { Button } from '../../../components/Button';
import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { InfoRow } from '../../../components/InfoRow';
import { Sheet } from '../../../components/Sheet';
import { useAuth } from '../../../helpers/auth';
import { rupiah } from '../../../helpers/format';
import { toNumber } from '../../../helpers/number';
import { common } from '../../../styles/common';
import { READ as TRANSACTION_READ } from '../../transaction/services/rbac';
import { closeSummary, type Closed } from '../helpers/summary';

const DENOMINATIONS = [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100];

export const shareSummary = (outlet: string, rows: [string, string][]) =>
  Share.share({ message: [`Laporan Tutup Kasir - ${outlet}`, ...rows.map(([l, v]) => `${l}: ${v}`)].join('\n') });

/** Count, close, then show the summary. `onClosed` reloads the page behind. */
export function CloseShiftSheet(props: { shiftId: string; onClosed: () => void; onClose: () => void }) {
  const { outlet, request } = useAuth();
  const [cash, setCash] = useState('');
  const [counts, setCounts] = useState<Record<number, string> | null>(null);
  const [unpaid, setUnpaid] = useState(0);
  const [summary, setSummary] = useState<[string, string][] | null>(null);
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
    setSummary(closeSummary(closed));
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

  if (summary) {
    return (
      <Sheet
        title="Ringkasan Tutup Kasir"
        onClose={props.onClose}
        footer={
          <View style={styles.footerRow}>
            <Button title="Bagikan" variant="outline" onPress={() => shareSummary(outlet?.name ?? '', summary)} style={styles.flexBtn} />
            <Button title="Selesai" onPress={props.onClose} style={styles.flexBtn} />
          </View>
        }
      >
        {summary.map(([label, value]) => (
          <InfoRow key={label} label={label} value={value} />
        ))}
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
      {!!unpaid && <ErrorText>Ada {unpaid} pesanan belum dibayar. Anda tetap bisa menutup kasir.</ErrorText>}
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
  footerRow: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
});
