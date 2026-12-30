import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AlertInfo } from '../../../components/AlertInfo';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { Icon } from '../../../components/Icon';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { PageTitle } from '../../../components/PageTitle';
import { Screen } from '../../../components/Screen';
import { useAuth } from '../../../helpers/auth';
import { time } from '../../../helpers/format';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { colors, font, radius, tags } from '../../../styles/theme';
import { SHIFT_OPEN } from '../../cashier/services/rbac';
import { CloseShiftSheet } from '../components/CloseShiftSheet';
import { LastShiftCard, type LastShift } from '../components/LastShiftCard';
import { OpenShiftSheet } from '../components/OpenShiftSheet';
import { Participants, type Participant } from '../components/Participants';
import { ShiftGuide } from '../components/ShiftGuide';
import { duration, isOverdue, show, type Money } from '../helpers/summary';
import { SHIFT_UPDATE } from '../services/rbac';

type Shift = {
  id: string;
  shift_owner_id: string;
  shift_owner?: { name?: string } | null;
  start_time: string;
  opening_cash: Money;
  total_cash_in?: Money;
  total_cash_out?: Money;
  total_transactions?: number;
  participants: Participant[];
};

/** Focused Shift screen: active shift session + staff on duty + Open/Close Shift. */
export default function ShiftPage() {
  const { session, outlet, request } = useAuth();
  // undefined: loading; null: no open shift.
  const [shift, setShift] = useState<Shift | null | undefined>();
  const [required, setRequired] = useState(true);
  // 'none': this outlet never closed a shift. undefined: not looked up, or the lookup failed.
  const [last, setLast] = useState<LastShift | 'none'>();
  const [sheet, setSheet] = useState<'open' | 'close' | null>(null);
  // Kept apart from `shift`: the close sheet stays open after the shift is gone.
  const [closingId, setClosingId] = useState('');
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
      // Context for the next opening only, so a failure just hides the card.
      const closed = current
        ? null
        : await request<{ data: { id: string }[] }>(`/shifts?outlet_id=${outlet?.id}&status=closed&limit=1`).catch(() => null);
      const lastId = closed?.data[0]?.id;
      if (!closed) setLast(undefined);
      else setLast(lastId ? await request<LastShift>(`/shifts/${lastId}`).catch(() => undefined) : 'none');
      setShift(current);
    } catch (e) {
      setShift(undefined);
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  useFocusEffect(
    useCallback(() => {
      load();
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

  const mine = shift?.participants.find((p) => p.user_id === session.userId);
  const active = !!mine && !mine.participant_removed_at;
  // Same rule as the API: on duty, shift owner, or an owner of any outlet.
  const isOwner = session.outlets.some((o) => o.role.split(', ').includes('owner'));
  const canClose = can(SHIFT_UPDATE) && (active || isOwner || shift?.shift_owner_id === session.userId);
  const owner = shift?.shift_owner?.name ?? shift?.participants.find((p) => p.user_id === shift.shift_owner_id)?.user_name ?? '-';
  // The open shift as this user sees it: on duty, removed from it, or only looking on.
  const state = active
    ? ({ icon: 'lockOpen', severity: 'success', note: '' } as const)
    : mine
      ? ({ icon: 'ban', severity: 'danger', note: 'Anda telah dikeluarkan dari kasir bertugas. Hubungi penanggung jawab untuk mengaktifkan kembali.' } as const)
      : ({ icon: 'eye', severity: 'warn', note: 'Anda bukan kasir bertugas saat ini. Untuk ikut bertugas, minta penanggung jawab menambahkan Anda.' } as const);

  const idle = shift === null && required && last !== undefined;

  return (
    <Screen
      inTab
      footer={
        idle && can(SHIFT_OPEN) ? (
          <Button title="Buka Kasir" onPress={() => setSheet('open')} />
        ) : shift &&
        canClose && (
          <Button
            title="Tutup Kasir"
            variant="danger"
            disabled={busy}
            onPress={() => {
              setClosingId(shift.id);
              setSheet('close');
            }}
          />
        )
      }
    >
      <View style={styles.headerRow}>
        <PageTitle title="Shift" />
        {!(idle && last === 'none') && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Riwayat Shift"
            onPress={() => router.push('/shift/history')}
            style={({ pressed }) => [styles.historyBtn, pressed && { opacity: 0.75 }]}
          >
            <Icon name="clock" size={14} color={colors.text} />
            <Text style={styles.historyText}>Riwayat</Text>
          </Pressable>
        )}
      </View>
      {!!error && <ErrorRetry message={error} onRetry={load} />}
      {shift === undefined && !error && <Loading />}
      {idle && (
        <>
          <Card style={styles.sessionCard}>
            <View style={styles.statusTitleRow}>
              <View style={[styles.statusDot, { backgroundColor: colors.faint }]} />
              <Text style={styles.statusTitle}>Belum ada shift berjalan</Text>
            </View>
            <Text style={styles.statusMeta}>
              {!can(SHIFT_OPEN)
                ? 'Anda tidak memiliki akses untuk membuka kasir. Hubungi pemilik outlet.'
                : last === 'none'
                  ? 'Buka kasir untuk memulai shift pertama di outlet ini.'
                  : 'Cocokkan uang di laci dengan kas akhir di bawah, lalu buka kasir.'}
            </Text>
          </Card>
          {last === 'none' ? <ShiftGuide /> : <LastShiftCard shift={last!} />}
        </>
      )}
      {shift === null && !idle && (
        <EmptyState
          icon="lock"
          title={required ? 'Belum ada shift berjalan' : 'Buka/tutup kasir tidak diwajibkan'}
          description={
            !required
              ? 'Outlet ini langsung berjualan tanpa membuka kasir, jadi shift tidak dicatat.'
              : can(SHIFT_OPEN)
                ? 'Buka kasir untuk memulai shift baru.'
                : 'Anda tidak memiliki akses untuk membuka kasir. Hubungi pemilik outlet.'
          }
          action={required && can(SHIFT_OPEN) ? { title: 'Buka Kasir', onPress: () => setSheet('open') } : undefined}
        />
      )}

      {!!actionError && <ErrorText assertive>{actionError}</ErrorText>}

      {shift && (
        <>
          {!!state.note && <AlertInfo severity={state.severity} icon={state.icon} description={state.note} />}
          {isOverdue(shift.start_time, now) && (
            <AlertInfo
              severity="warn"
              icon="warning"
              title="Kasir belum ditutup?"
              description={`Shift ini sudah berjalan ${duration(shift.start_time, now)}.`}
            />
          )}

          {/* Compact Active Shift Session Card */}
          <Card style={styles.sessionCard}>
            <View style={styles.statusTop}>
              <View style={styles.statusTitleRow}>
                <View style={[styles.statusDot, { backgroundColor: tags[state.severity].fg }]} />
                <Text style={styles.statusTitle}>Shift Sedang Berjalan</Text>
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

            <View style={styles.strip}>
              <View style={styles.stripCol}>
                <Text style={styles.stripLabel}>Kas Awal</Text>
                <Text adjustsFontSizeToFit numberOfLines={1} style={styles.stripVal}>
                  {show(shift.opening_cash)}
                </Text>
              </View>
              <View style={[styles.stripCol, styles.stripColRight]}>
                <Text style={styles.stripLabel}>Transaksi Aktif</Text>
                <Text style={styles.stripVal}>{shift.total_transactions ?? 0}</Text>
              </View>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Buka Kas Laci, masuk ${show(shift.total_cash_in ?? 0)}, keluar ${show(shift.total_cash_out ?? 0)}`}
              onPress={() => router.push('/shift/cash')}
              style={({ pressed }) => [styles.cashRow, pressed && { opacity: 0.7 }]}
            >
              <Icon name="wallet" size={16} color={colors.primary600} />
              <View style={styles.cashBody}>
                <Text style={styles.cashTitle}>Kas Laci</Text>
                <Text style={styles.stripLabel}>
                  +{show(shift.total_cash_in ?? 0)} masuk · −{show(shift.total_cash_out ?? 0)} keluar
                </Text>
              </View>
              <Icon name="chevronRight" size={12} color={colors.faint} />
            </Pressable>
          </Card>

          {/* Staff on Duty */}
          <Participants
            shiftId={shift.id}
            ownerId={shift.shift_owner_id}
            people={shift.participants}
            busy={busy}
            act={act}
          />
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  historyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: radius.full,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  historyText: { fontSize: font.label, fontWeight: '600', color: colors.text },

  sessionCard: { paddingVertical: 15, paddingHorizontal: 16, gap: 6 },
  statusTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  statusTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  statusDot: { width: 8, height: 8, borderRadius: radius.full },
  statusTitle: { fontSize: font.body, fontWeight: '700', color: colors.text },
  durationPill: { paddingVertical: 3, paddingHorizontal: 10, borderRadius: radius.full },
  durationText: { fontSize: 11, fontWeight: '700' },
  statusMeta: { fontSize: font.caption, color: colors.muted },

  strip: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  cashRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  cashBody: { flex: 1, gap: 2 },
  cashTitle: { fontSize: font.label, fontWeight: '700', color: colors.text },
  stripCol: { flex: 1, gap: 2 },
  stripColRight: { alignItems: 'flex-end' },
  stripLabel: { fontSize: font.caption, color: colors.muted },
  stripVal: { fontSize: font.lead, fontWeight: '800', color: colors.text },
});
