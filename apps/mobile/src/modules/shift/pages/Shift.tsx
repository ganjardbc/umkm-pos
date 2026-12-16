import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Share, Text, View } from 'react-native';

import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { useAuth } from '../../../helpers/auth';
import { toNumber } from '../../../helpers/number';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { Field } from '../../../components/Field';
import { InfoRow } from '../../../components/InfoRow';
import { Screen } from '../../../components/Screen';
import { common } from '../../../styles/common';
import { rupiah } from '../../cashier/helpers/cart';
import { READ as TRANSACTION_READ } from '../../transaction/services/rbac';
import { CashEntryForm } from '../components/CashEntryForm';
import { Participants, type Participant } from '../components/Participants';
import { closeSummary, type Closed, type Money } from '../helpers/summary';
import { SHIFT_UPDATE } from '../services/rbac';

type Shift = Closed & {
  id: string;
  status: string;
  shift_owner_id: string;
  start_time: string;
  expected_cash_live?: Money;
  total_transactions?: number;
  participants: Participant[];
  cash_entries: { id: string; type: 'in' | 'out'; amount: Money; reason: string }[];
};

export default function ShiftPage() {
  const { session, outlet, request } = useAuth();
  // undefined: loading; null: no open shift.
  const [shift, setShift] = useState<Shift | null | undefined>();
  const [closed, setClosed] = useState<Shift | null>(null);
  const [required, setRequired] = useState(true);
  const [closing, setClosing] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const can = (code: string) => !!outlet?.permissions.includes(code);

  const load = async () => {
    setError('');
    try {
      const open = await request<{ data: { id: string }[] }>(`/shifts?outlet_id=${outlet?.id}&status=open&limit=1`);
      const id = open.data[0]?.id;
      setShift(id ? await request<Shift>(`/shifts/${id}`) : null);
      const setting = await request<{ shift_required: boolean }>(`/shifts/outlet/${outlet?.id}/setting`).catch(() => null);
      setRequired(setting?.shift_required !== false);
    } catch (e) {
      setShift(undefined);
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, [outlet?.id]),
  );

  // Cash entries are not safe to repeat: reload after every attempt so the cashier sees what landed.
  const act = async (send: () => Promise<unknown>) => {
    setBusy(true);
    setActionError('');
    let ok = true;
    try {
      await send();
    } catch (e) {
      ok = false;
      setActionError(`${e instanceof Error ? e.message : e} Cek data di layar sebelum mengulang.`);
    }
    await load();
    setBusy(false);
    return ok;
  };

  const close = async () => {
    if (!shift) return;
    setBusy(true);
    // Same count as the web: unpaid orders among the latest 100. Warns, never blocks.
    const unpaid = can(TRANSACTION_READ)
      ? await request<{ data: { payment_method: string }[] }>(`/transactions?outlet_id=${outlet?.id}&is_cancelled=false&page=1&limit=100`)
          .then(({ data }) => data.filter((t) => t.payment_method === 'pending').length)
          .catch(() => 0)
      : 0;
    setBusy(false);
    Alert.alert('Tutup Kasir?', `Kas akhir ${rupiah(toNumber(closing))}.${unpaid ? ` Masih ada ${unpaid} pesanan belum dibayar.` : ''}`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Tutup Kasir',
        style: 'destructive',
        onPress: () =>
          act(async () => {
            try {
              setClosed(await request<Shift>(`/shifts/${shift.id}/close`, { method: 'PATCH', body: { closing_cash: toNumber(closing) } }));
            } catch (e) {
              // The answer can get lost after the close went through.
              const now = await request<Shift>(`/shifts/${shift.id}`).catch(() => null);
              if (now?.status !== 'closed') throw e;
              setClosed(now);
            }
          }),
      },
    ]);
  };

  if (!outlet || !session) return null;

  if (closed) {
    const rows = closeSummary(closed);
    return (
      <Screen title="Ringkasan Tutup Kasir">
        <Card>
          {rows.map(([label, value]) => (
            <InfoRow key={label} label={label} value={value} />
          ))}
        </Card>
        <Button
          title="Bagikan"
          variant="outline"
          onPress={() => Share.share({ message: [`Laporan Tutup Kasir - ${outlet.name}`, ...rows.map(([l, v]) => `${l}: ${v}`)].join('\n') })}
        />
      </Screen>
    );
  }

  const active = !!shift?.participants.some((p) => p.user_id === session.userId && !p.participant_removed_at);

  return (
    <Screen title="Shift">
      {!!error && <ErrorRetry message={error} onRetry={load} />}
      {shift === undefined && !error && <Loading />}
      <LoadingOverlay visible={busy} />
      {shift === null && <EmptyState icon="desktop" title="Kasir belum dibuka" description="Buka kasir dari tab Kasir." action={{ title: 'Ke Kasir', onPress: () => router.dismissTo('/cashier') }} />}
      {!!actionError && <Text accessibilityLiveRegion="assertive" style={common.error}>{actionError}</Text>}
      {shift && (
        <>
          <Card>
            <InfoRow label="Dibuka" value={new Date(shift.start_time).toLocaleString('id-ID')} />
            <InfoRow label="Kas Awal" value={rupiah(shift.opening_cash ?? 0)} />
            <InfoRow label="Kas Masuk" value={rupiah(shift.total_cash_in ?? 0)} />
            <InfoRow label="Kas Keluar" value={rupiah(shift.total_cash_out ?? 0)} />
            <InfoRow label="Transaksi" value={String(shift.total_transactions ?? 0)} />
            {shift.expected_cash_live != null && <InfoRow label="Kas seharusnya saat ini" value={rupiah(shift.expected_cash_live)} />}
          </Card>
          {!!shift.cash_entries.length && (
            <Card>
              {shift.cash_entries.map((entry) => (
                <View key={entry.id}>
                  <InfoRow label={entry.reason} value={`${entry.type === 'out' ? '-' : '+'}${rupiah(entry.amount ?? 0)}`} />
                </View>
              ))}
            </Card>
          )}
          {required && active && can(SHIFT_UPDATE) && (
            <CashEntryForm busy={busy} onSubmit={(entry) => act(() => request(`/shifts/${shift.id}/cash-entries`, { method: 'POST', body: entry }))} />
          )}
          <Participants shiftId={shift.id} ownerId={shift.shift_owner_id} people={shift.participants} busy={busy} act={act} />
          {can(SHIFT_UPDATE) && (
            <Card>
              <Field label="Kas akhir (Rp)" keyboardType="number-pad" onChangeText={setClosing} value={closing} />
              <Button title="Tutup Kasir" variant="danger" disabled={busy || closing === ''} onPress={close} />
            </Card>
          )}
        </>
      )}
    </Screen>
  );
}
