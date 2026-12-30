import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AlertInfo } from '../../../components/AlertInfo';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { Icon } from '../../../components/Icon';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { Screen } from '../../../components/Screen';
import { useAuth } from '../../../helpers/auth';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { colors, font, radius, tags } from '../../../styles/theme';
import { CashEntries, type CashEntryRow } from '../components/CashEntries';
import { CashEntryForm } from '../components/CashEntryForm';
import { type Participant } from '../components/Participants';
import { show, type Money } from '../helpers/summary';
import { SHIFT_UPDATE } from '../services/rbac';

type OpenShift = {
  id: string;
  opening_cash: Money;
  total_cash_in?: Money;
  total_cash_out?: Money;
  expected_cash_live?: Money;
  participants: Participant[];
  cash_entries: CashEntryRow[];
};

/** Dedicated Cash Drawer screen: expected cash, cash in/out totals, and cash entry log. */
export default function CashDrawerPage() {
  const { session, outlet, request } = useAuth();
  const [shift, setShift] = useState<OpenShift | null | undefined>();
  const [required, setRequired] = useState(true);
  const [sheet, setSheet] = useState<'in' | 'out' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const can = (code: string) => !!outlet?.permissions.includes(code);

  const load = async () => {
    setError('');
    try {
      const open = await request<{ data: { id: string }[] }>(`/shifts?outlet_id=${outlet?.id}&status=open&limit=1`);
      const id = open.data[0]?.id;
      const current = id ? await request<OpenShift>(`/shifts/${id}`) : null;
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
  const canRecord = required && active && can(SHIFT_UPDATE);
  const count = (type: 'in' | 'out') => shift?.cash_entries.filter((e) => e.type === type).length ?? 0;
  const recent = [...(shift?.cash_entries ?? [])].reverse();
  const failure = !!actionError && <ErrorText assertive>{actionError}</ErrorText>;

  return (
    <Screen
      title="Kas Laci"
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
      {!!error && <ErrorRetry message={error} onRetry={load} />}
      {shift === undefined && !error && <Loading />}

      {shift === null && (
        <EmptyState
          icon="wallet"
          title={required ? 'Shift belum dibuka' : 'Kas laci tidak dicatat'}
          description={
            required
              ? 'Buka shift terlebih dahulu untuk mencatat kas masuk dan kas keluar.'
              : 'Outlet ini tidak mewajibkan buka/tutup kasir.'
          }
          action={required ? { title: 'Buka Halaman Shift', onPress: () => router.navigate('/shift') } : undefined}
        />
      )}

      {!(shift && canRecord) && failure}

      {shift && (
        <>
          {!active && (
            <AlertInfo
              severity={mine ? 'danger' : 'warn'}
              icon={mine ? 'ban' : 'eye'}
              description={
                mine
                  ? 'Anda telah dikeluarkan dari shift ini sehingga tidak dapat mencatat kas.'
                  : 'Anda bukan kasir bertugas di shift ini (hanya lihat).'
              }
            />
          )}

          {/* Expected Cash (Owner) or Compact Hidden Card (Cashier) */}
          {shift.expected_cash_live != null ? (
            <Card style={styles.expectedCard}>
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
              <Text style={styles.expectedMeta}>Kas Awal: {show(shift.opening_cash)}</Text>
            </Card>
          ) : (
            <View style={styles.hiddenBar}>
              <Icon name="eyeSlash" size={14} color={colors.muted} />
              <Text style={styles.hiddenText}>
                Kas seharusnya disembunyikan · Kas Awal {show(shift.opening_cash)}
              </Text>
            </View>
          )}

          {/* 2-Column Cash In / Cash Out Summary */}
          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Kas Masuk</Text>
              <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.summaryVal, { color: tags.success.fg }]}>
                {show(shift.total_cash_in ?? 0)}
              </Text>
              <Text style={styles.summaryHint}>{count('in')} catatan</Text>
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Kas Keluar</Text>
              <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.summaryVal, { color: colors.danger }]}>
                {show(shift.total_cash_out ?? 0)}
              </Text>
              <Text style={styles.summaryHint}>{count('out')} catatan</Text>
            </View>
          </View>

          <CashEntries entries={recent} />
        </>
      )}

      <LoadingOverlay visible={busy && !sheet} />

      {shift && sheet && (
        <CashEntryForm
          busy={busy}
          initialType={sheet}
          onClose={() => setSheet(null)}
          onSubmit={async (entry) => {
            const ok = await act(() => request(`/shifts/${shift.id}/cash-entries`, { method: 'POST', body: entry }));
            setSheet(null);
            return ok;
          }}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  expectedCard: { paddingVertical: 15, paddingHorizontal: 16, gap: 4 },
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
  expectedMeta: { fontSize: font.caption, color: colors.muted },

  hiddenBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: colors.imageBg,
  },
  hiddenText: { flex: 1, fontSize: font.caption, color: colors.muted },

  summaryRow: { flexDirection: 'row', gap: 10 },
  summaryCard: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.divider,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 3,
  },
  summaryLabel: { fontSize: font.caption, fontWeight: '600', color: colors.muted },
  summaryVal: { fontSize: font.lead, fontWeight: '800', color: colors.text },
  summaryHint: { fontSize: 11, color: colors.faint },

  footerRow: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
});
