import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ErrorText } from '../../../components/ErrorText';
import { time } from '../../../helpers/format';
import { Button } from '../../../components/Button';
import { AlertInfo } from '../../../components/AlertInfo';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { Icon } from '../../../components/Icon';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { PageTitle } from '../../../components/PageTitle';
import { Screen } from '../../../components/Screen';
import { Sheet } from '../../../components/Sheet';
import { Tabs } from '../../../components/Tabs';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';
import { colors, tags } from '../../../styles/theme';
import { SHIFT_OPEN } from '../../cashier/services/rbac';
import { CashEntries, type CashEntryRow } from '../components/CashEntries';
import { CashEntryForm } from '../components/CashEntryForm';
import { CloseShiftSheet } from '../components/CloseShiftSheet';
import { OpenShiftSheet } from '../components/OpenShiftSheet';
import { Participants, type Participant } from '../components/Participants';
import { ShiftHistory } from '../components/ShiftHistory';
import { duration, show, type Money } from '../helpers/summary';
import { SHIFT_UPDATE } from '../services/rbac';
import { useFocusEffect } from '../../../helpers/useFocusEffect';

type Shift = {
  id: string;
  shift_owner_id: string;
  shift_owner?: { name?: string } | null;
  start_time: string;
  opening_cash: Money;
  total_cash_in?: Money;
  total_cash_out?: Money;
  expected_cash_live?: Money;
  total_transactions?: number;
  participants: Participant[];
  cash_entries: CashEntryRow[];
};

// Mirrors the web's /shift: today's shift and the history.
export default function ShiftPage() {
  const { session, outlet, request } = useAuth();
  const [tab, setTab] = useState<'today' | 'history'>('today');
  // undefined: loading; null: no open shift.
  const [shift, setShift] = useState<Shift | null | undefined>();
  const [required, setRequired] = useState(true);
  const [sheet, setSheet] = useState<'open' | 'close' | 'in' | 'out' | 'entries' | null>(null);
  // Kept apart from `shift`: the close sheet stays open after the shift is gone.
  const [closingId, setClosingId] = useState('');
  const [userCount, setUserCount] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const can = (code: string) => !!outlet?.permissions.includes(code);

  const load = async () => {
    setError('');
    setNow(Date.now());
    try {
      const open = await request<{ data: { id: string }[] }>(`/shifts?outlet_id=${outlet?.id}&status=open&limit=1`);
      const id = open.data[0]?.id;
      const current = id ? await request<Shift>(`/shifts/${id}`) : null;
      const setting = await request<{ shift_required: boolean }>(`/shifts/outlet/${outlet?.id}/setting`).catch(() => null);
      setRequired(setting?.shift_required !== false);
      setShift(current);
    } catch (e) {
      setShift(undefined);
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  useFocusEffect(
    useCallback(() => {
      load();
      // Decides whether "Kasir Bertugas" matters. Without user.read, the participants decide.
      request<{ meta?: { total?: number } }>('/users?page=1&limit=1')
        .then((res) => setUserCount(res.meta?.total ?? null))
        .catch(() => setUserCount(null));
      const timer = setInterval(() => setNow(Date.now()), 60000);
      // A tab stays mounted: leaving it, or switching outlet, must not keep old data or forms.
      return () => {
        clearInterval(timer);
        setShift(undefined);
        setSheet(null);
        setActionError('');
      };
    }, [outlet?.id]),
  );

  useEffect(() => setTab('today'), [outlet?.id]);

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

  if (!outlet || !session) return null;

  const header = (
    <>
      <PageTitle title="Shift" />
      <Tabs items={[{ value: 'today', label: 'Hari Ini' }, { value: 'history', label: 'Riwayat' }]} selected={tab} onSelect={setTab} />
    </>
  );

  if (tab === 'history') return <ShiftHistory header={header} />;

  const mine = shift?.participants.find((p) => p.user_id === session.userId);
  const active = !!mine && !mine.participant_removed_at;
  const canRecord = required && active && can(SHIFT_UPDATE);
  // Same rule as the API: on duty, shift owner, or an owner of any outlet.
  const isOwner = session.outlets.some((o) => o.role.split(', ').includes('owner'));
  const canClose = can(SHIFT_UPDATE) && (active || isOwner || shift?.shift_owner_id === session.userId);
  const showStaff = !!shift && (userCount ?? shift.participants.length) > 1;
  const count = (type: 'in' | 'out') => shift?.cash_entries.filter((e) => e.type === type).length ?? 0;
  const owner = shift?.shift_owner?.name ?? shift?.participants.find((p) => p.user_id === shift.shift_owner_id)?.user_name ?? '-';
  // The open shift as this user sees it: on duty, removed from it, or only looking on.
  const state = active
    ? ({ icon: 'lockOpen', severity: 'success', note: '' } as const)
    : mine
      ? ({ icon: 'ban', severity: 'danger', note: 'Anda telah dikeluarkan dari kasir bertugas. Hubungi penanggung jawab untuk mengaktifkan kembali.' } as const)
      : ({ icon: 'eye', severity: 'warn', note: 'Anda bukan kasir bertugas saat ini. Untuk ikut bertugas, minta penanggung jawab menambahkan Anda.' } as const);
  // Newest first; a copy, so the loaded shift is not reordered.
  const recent = [...(shift?.cash_entries ?? [])].reverse();
  const money = shift
    ? [
        ['Kas Awal', show(shift.opening_cash), 'Saat kasir dibuka'],
        ['Kas Masuk', show(shift.total_cash_in ?? 0), `${count('in')} catatan`],
        ['Kas Keluar', show(shift.total_cash_out ?? 0), `${count('out')} catatan`],
        ['Transaksi', String(shift.total_transactions ?? 0), 'Tidak termasuk yang dibatalkan'],
      ]
    : [];

  // Shown next to the pinned buttons when there are any, so it is seen wherever the page is scrolled.
  const failure = !!actionError && <ErrorText assertive>{actionError}</ErrorText>;

  return (
    <Screen
      inTab
      footer={
        shift &&
        canRecord && (
          <>
            {failure}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Button title="+ Kas Masuk" disabled={busy} onPress={() => setSheet('in')} />
              </View>
              <View style={{ flex: 1 }}>
                <Button title="- Kas Keluar" variant="danger" disabled={busy} onPress={() => setSheet('out')} />
              </View>
            </View>
          </>
        )
      }
    >
      {header}
      {!!error && <ErrorRetry message={error} onRetry={load} />}
      {shift === undefined && !error && <Loading />}
      {shift === null && (
        <EmptyState
          icon="lock"
          title={required ? 'Kasir belum dibuka' : 'Buka/tutup kasir tidak diwajibkan'}
          description={
            !required
              ? 'Outlet ini langsung berjualan tanpa membuka kasir, jadi kas tidak dicatat.'
              : can(SHIFT_OPEN)
                ? 'Buka kasir untuk mulai menerima transaksi.'
                : 'Anda tidak memiliki akses untuk membuka kasir. Hubungi pemilik outlet.'
          }
          action={required && can(SHIFT_OPEN) ? { title: 'Buka Kasir', onPress: () => setSheet('open') } : undefined}
        />
      )}
      {!(shift && canRecord) && failure}
      {shift && (
        <>
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={common.bold}>Kasir sedang buka</Text>
                <Text style={common.muted}>{duration(shift.start_time, now)}</Text>
              </View>
              <View style={[common.stepNumber, { backgroundColor: tags[state.severity].bg }]}>
                <Icon name={state.icon} color={tags[state.severity].fg} />
              </View>
            </View>
            <AlertInfo
              severity="info"
              icon="info"
              description={`Dibuka ${owner} pukul ${time(shift.start_time)}`}
            />
            {!!state.note && <AlertInfo severity={state.severity} icon={state.icon} description={state.note} />}
          </Card>

          <Card>
            {shift.expected_cash_live != null ? (
              <View style={{ gap: 4 }}>
                <Text style={common.muted}>Kas Seharusnya</Text>
                <Text style={common.title}>{show(shift.expected_cash_live)}</Text>
                <Text style={common.muted}>Hanya terlihat oleh pemilik. Diperbarui saat halaman dimuat ulang.</Text>
              </View>
            ) : (
              <View style={styles.hidden}>
                <Text style={common.value}>Kas seharusnya disembunyikan</Text>
                <Text style={common.muted}>Hitung uang di laci dulu. Angka sistem muncul setelah kas akhir diisi.</Text>
              </View>
            )}
            <View style={[common.chips, common.divided]}>
              {money.map(([label, value, hint]) => (
                <View key={label} style={styles.money}>
                  <Text style={common.muted}>{label}</Text>
                  <Text style={common.bold}>{value}</Text>
                  <Text style={common.muted}>{hint}</Text>
                </View>
              ))}
            </View>
          </Card>

          <CashEntries
            entries={recent.slice(0, 3)}
            action={recent.length > 3 && <Button small title={`Semua (${recent.length})`} variant="outline" onPress={() => setSheet('entries')} />}
          />

          {showStaff && <Participants shiftId={shift.id} ownerId={shift.shift_owner_id} people={shift.participants} busy={busy} act={act} />}

          {/* Set apart so it is not mistaken for the red button pinned below. */}
          {canClose && (
            <View style={{ marginTop: 24 }}>
              <Button
                title="Tutup Kasir"
                variant="danger"
                disabled={busy}
                onPress={() => {
                  setClosingId(shift.id);
                  setSheet('close');
                }}
              />
            </View>
          )}
        </>
      )}

      <LoadingOverlay visible={busy && !sheet} />
      {sheet === 'open' && (
        <OpenShiftSheet
          onClose={() => setSheet(null)}
          onDone={() => {
            setSheet(null);
            load();
          }}
        />
      )}
      {sheet === 'close' && <CloseShiftSheet shiftId={closingId} onClosed={load} onClose={() => setSheet(null)} />}
      {sheet === 'entries' && (
        <Sheet title="Semua Catatan Kas" onClose={() => setSheet(null)}>
          <CashEntries entries={recent} />
          <Button title="Tutup" variant="text" onPress={() => setSheet(null)} />
        </Sheet>
      )}
      {shift && (sheet === 'in' || sheet === 'out') && (
        <Sheet title="Catat Kas" busy={busy} onClose={() => setSheet(null)}>
          <CashEntryForm
            busy={busy}
            initialType={sheet}
            onSubmit={async (entry) => {
              const ok = await act(() => request(`/shifts/${shift.id}/cash-entries`, { method: 'POST', body: entry }));
              // Closed either way: a failure shows on the page, next to the reloaded list, so a lost answer is not sent twice.
              setSheet(null);
              return ok;
            }}
          />
          <Button title="Batal" variant="text" disabled={busy} onPress={() => setSheet(null)} />
        </Sheet>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  money: { flexGrow: 1, flexBasis: '46%', gap: 4 },
  hidden: { gap: 4, padding: 12, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border },
});
