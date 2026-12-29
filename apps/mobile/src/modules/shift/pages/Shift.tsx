import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AlertInfo } from '../../../components/AlertInfo';
import { Button } from '../../../components/Button';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { Icon } from '../../../components/Icon';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { PageTitle } from '../../../components/PageTitle';
import { Screen } from '../../../components/Screen';
import { Sheet } from '../../../components/Sheet';
import { Tabs } from '../../../components/Tabs';
import { useAuth } from '../../../helpers/auth';
import { time } from '../../../helpers/format';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { colors, font, radius, tags } from '../../../styles/theme';
import { SHIFT_OPEN } from '../../cashier/services/rbac';
import { CashEntries, type CashEntryRow } from '../components/CashEntries';
import { CashEntryForm } from '../components/CashEntryForm';
import { CloseShiftSheet } from '../components/CloseShiftSheet';
import { OpenShiftSheet } from '../components/OpenShiftSheet';
import { Participants, type Participant } from '../components/Participants';
import { ShiftHistory } from '../components/ShiftHistory';
import { duration, show, type Money } from '../helpers/summary';
import { SHIFT_UPDATE } from '../services/rbac';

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
  const failure = !!actionError && <ErrorText assertive>{actionError}</ErrorText>;

  return (
    <Screen
      inTab
      footer={
        shift &&
        canRecord && (
          <>
            {failure}
            <View style={styles.footerRow}>
              <Button title="+ Kas Masuk" disabled={busy} onPress={() => setSheet('in')} style={styles.flexBtn} />
              <Button title="- Kas Keluar" variant="danger" disabled={busy} onPress={() => setSheet('out')} style={styles.flexBtn} />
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
          {/* Live Status Banner */}
          <View style={[styles.statusCard, { borderLeftColor: tags[state.severity].fg }]}>
            <View style={styles.statusTop}>
              <View style={styles.statusTitleRow}>
                <View style={[styles.statusDot, { backgroundColor: tags[state.severity].fg }]} />
                <Text style={styles.statusTitle}>Kasir Sedang Buka</Text>
              </View>
              <View style={[styles.durationPill, { backgroundColor: tags[state.severity].bg }]}>
                <Text style={[styles.durationText, { color: tags[state.severity].fg }]}>
                  {duration(shift.start_time, now)}
                </Text>
              </View>
            </View>
            <Text style={styles.statusMeta}>
              Dibuka oleh {owner} · pukul {time(shift.start_time)}
            </Text>
          </View>

          {!!state.note && <AlertInfo severity={state.severity} icon={state.icon} description={state.note} />}

          {/* Expected Cash Highlight */}
          {shift.expected_cash_live != null ? (
            <View style={styles.expectedCard}>
              <View style={styles.expectedTop}>
                <Text style={styles.expectedLabel}>Kas Seharusnya</Text>
                <View style={styles.ownerBadge}>
                  <Icon name="eye" size={11} color={colors.muted} />
                  <Text style={styles.ownerBadgeText}>Pemilik</Text>
                </View>
              </View>
              <Text adjustsFontSizeToFit numberOfLines={1} style={styles.expectedAmount}>
                {show(shift.expected_cash_live)}
              </Text>
              <Text style={styles.expectedHint}>Diperbarui saat halaman dimuat ulang.</Text>
            </View>
          ) : (
            <View style={styles.hiddenCard}>
              <View style={styles.hiddenIcon}>
                <Icon name="eyeSlash" size={16} color={colors.muted} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.hiddenTitle}>Kas seharusnya disembunyikan</Text>
                <Text style={styles.hiddenDesc}>Hitung uang di laci dulu. Angka sistem muncul setelah kas akhir diisi.</Text>
              </View>
            </View>
          )}

          {/* 2x2 Shift Metrics Grid */}
          <View style={styles.grid}>
            <View style={styles.metricCard}>
              <Text style={styles.metricLabel}>Kas Awal</Text>
              <Text adjustsFontSizeToFit numberOfLines={1} style={styles.metricVal}>{show(shift.opening_cash)}</Text>
              <Text style={styles.metricHint}>Saat kasir dibuka</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={styles.metricLabel}>Transaksi</Text>
              <Text style={styles.metricVal}>{shift.total_transactions ?? 0}</Text>
              <Text style={styles.metricHint}>Transaksi aktif</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={styles.metricLabel}>Kas Masuk</Text>
              <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.metricVal, { color: tags.success.fg }]}>
                {show(shift.total_cash_in ?? 0)}
              </Text>
              <Text style={styles.metricHint}>{count('in')} catatan</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={styles.metricLabel}>Kas Keluar</Text>
              <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.metricVal, { color: colors.danger }]}>
                {show(shift.total_cash_out ?? 0)}
              </Text>
              <Text style={styles.metricHint}>{count('out')} catatan</Text>
            </View>
          </View>

          <CashEntries
            entries={recent.slice(0, 3)}
            action={recent.length > 3 && <Button small title={`Semua (${recent.length})`} variant="outline" onPress={() => setSheet('entries')} />}
          />

          {showStaff && <Participants shiftId={shift.id} ownerId={shift.shift_owner_id} people={shift.participants} busy={busy} act={act} />}

          {/* Set apart so it is not mistaken for the red button pinned below. */}
          {canClose && (
            <View style={styles.closeSection}>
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
        <Sheet
          title="Semua Catatan Kas"
          onClose={() => setSheet(null)}
          footer={<Button title="Tutup" variant="secondary" onPress={() => setSheet(null)} />}
        >
          <CashEntries entries={recent} />
        </Sheet>
      )}
      {shift && (sheet === 'in' || sheet === 'out') && (
        <CashEntryForm
          busy={busy}
          initialType={sheet}
          onClose={() => setSheet(null)}
          onSubmit={async (entry) => {
            const ok = await act(() => request(`/shifts/${shift.id}/cash-entries`, { method: 'POST', body: entry }));
            // Closed either way: a failure shows on the page, next to the reloaded list, so a lost answer is not sent twice.
            setSheet(null);
            return ok;
          }}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  statusCard: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.divider,
    borderLeftWidth: 4,
    paddingVertical: 13,
    paddingHorizontal: 14,
    gap: 6,
  },
  statusTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  statusTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  statusDot: { width: 8, height: 8, borderRadius: radius.full },
  statusTitle: { fontSize: font.body, fontWeight: '700', color: colors.text },
  durationPill: { paddingVertical: 3, paddingHorizontal: 10, borderRadius: radius.full },
  durationText: { fontSize: 11, fontWeight: '700' },
  statusMeta: { fontSize: font.caption, color: colors.muted },

  expectedCard: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.divider,
    paddingVertical: 15,
    paddingHorizontal: 16,
    gap: 4,
  },
  expectedTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  expectedLabel: { fontSize: font.caption, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  ownerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: radius.full,
    backgroundColor: colors.imageBg,
  },
  ownerBadgeText: { fontSize: 11, fontWeight: '600', color: colors.muted },
  expectedAmount: { fontSize: 28, fontWeight: '800', color: colors.text, letterSpacing: -0.5, marginTop: 2 },
  expectedHint: { fontSize: font.caption, color: colors.muted },

  hiddenCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: colors.imageBg,
  },
  hiddenIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hiddenTitle: { fontSize: font.label, fontWeight: '700', color: colors.text },
  hiddenDesc: { fontSize: font.caption, color: colors.muted, lineHeight: 17 },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metricCard: {
    flexGrow: 1,
    flexBasis: '46%',
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.divider,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 3,
  },
  metricLabel: { fontSize: font.caption, fontWeight: '600', color: colors.muted },
  metricVal: { fontSize: font.lead, fontWeight: '800', color: colors.text },
  metricHint: { fontSize: 11, color: colors.faint },

  closeSection: { paddingTop: 12 },
  footerRow: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
});
