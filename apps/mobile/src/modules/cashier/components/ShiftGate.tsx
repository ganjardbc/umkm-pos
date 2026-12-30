import { useCallback, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar } from '../../../components/Avatar';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { Icon } from '../../../components/Icon';
import { InfoRow } from '../../../components/InfoRow';
import { Loading } from '../../../components/Loading';
import { Screen } from '../../../components/Screen';
import { useAuth } from '../../../helpers/auth';
import { rupiah, time } from '../../../helpers/format';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { common } from '../../../styles/common';
import { colors, font, radius } from '../../../styles/theme';
import { OpenShiftSheet } from '../../shift/components/OpenShiftSheet';
import { lastClosingCash } from '../../shift/services/api';
import { SHIFT_OPEN } from '../services/rbac';
import { useCart } from '../stores/cart-context';

type Shift = { id: string; start_time: string; shift_owner?: { name?: string } | null };
type Participant = { user_id: string; participant_removed_at?: string | null };
type Page<T> = { data: T[] };

type State =
  | { kind: 'loading' }
  | { kind: 'ready' }
  | { kind: 'open'; lastCash: number | null }
  | { kind: 'taken'; owner: string; since: string }
  | { kind: 'blocked'; message: string }
  | { kind: 'error'; message: string };

/** Shows its children only when this cashier may sell, mirroring the Shift screen's EmptyState + OpenShiftSheet flow. */
export function ShiftGate({ children }: { children: ReactNode }) {
  const { session, outlet, request } = useAuth();
  const { setShift } = useCart();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [sheetOpen, setSheetOpen] = useState(false);
  const can = (code: string) => !!outlet?.permissions.includes(code);

  const load = async () => {
    if (!outlet || !session) return;
    const allow = (id?: string) => {
      setShift({ id, canSell: true });
      setState({ kind: 'ready' });
    };
    const deny = (next: State) => {
      setShift({ canSell: false });
      setState(next);
    };
    try {
      // Unreadable setting counts as required; the API is the final guard.
      const required = await request<{ shift_required: boolean }>(`/shifts/outlet/${outlet.id}/setting`)
        .then((s) => s.shift_required !== false)
        .catch(() => true);
      if (!required) return allow();

      const open = await request<Page<Shift>>(`/shifts?outlet_id=${outlet.id}&status=open&limit=1`);
      const shift = open.data[0];
      if (shift) {
        const list = await request<Page<Participant> | Participant[]>(`/shifts/${shift.id}/participants`);
        const active = (Array.isArray(list) ? list : list.data).some(
          (p) => p.user_id === session.userId && !p.participant_removed_at,
        );
        return active
          ? allow(shift.id)
          : deny({ kind: 'taken', owner: shift.shift_owner?.name ?? 'Penanggung jawab', since: shift.start_time });
      }
      if (!can(SHIFT_OPEN)) {
        return deny({ kind: 'blocked', message: 'Kasir belum dibuka, dan akun Anda tidak memiliki akses untuk membukanya.' });
      }
      deny({ kind: 'open', lastCash: await lastClosingCash(request, outlet.id) });
    } catch (e) {
      deny({ kind: 'error', message: e instanceof Error ? e.message : String(e) });
    }
  };

  // Re-check on every return to the screen: a shift can be closed from the web.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [outlet?.id]),
  );

  const reload = () => {
    setState({ kind: 'loading' });
    load();
  };

  if (state.kind === 'loading') return <Loading style={[common.screen, common.center]} />;
  if (state.kind === 'ready') return <>{children}</>;
  if (state.kind === 'error') {
    return (
      <Screen inTab title="Kasir">
        <ErrorRetry message={state.message} onRetry={reload} />
      </Screen>
    );
  }
  if (state.kind === 'taken') {
    const started = new Date(state.since);
    // A time alone would mislead for a shift left open since an earlier day.
    const day = started.toDateString() === new Date().toDateString()
      ? ''
      : `${started.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}, `;
    return (
      <Screen inTab title="Kasir" footer={<Button title="Muat Ulang" onPress={reload} />}>
        <Card style={styles.takenCard}>
          <View style={styles.identity}>
            <Avatar name={state.owner} size={44} round />
            <View style={styles.identityText}>
              <Text style={styles.name}>{state.owner} sedang bertugas</Text>
              <Text style={common.muted}>Dibuka {day}pukul {time(state.since)}</Text>
            </View>
          </View>
          <Text style={[common.message, styles.hint]}>Minta {state.owner} menambahkan Anda dari layar Shift.</Text>
        </Card>
      </Screen>
    );
  }
  if (state.kind === 'blocked') {
    return (
      <Screen inTab title="Kasir">
        <EmptyState
          icon="lock"
          title="Kasir Belum Tersedia"
          description={state.message}
          action={{ title: 'Muat Ulang', onPress: reload }}
        />
      </Screen>
    );
  }

  return (
    <Screen inTab title="Kasir" footer={<Button title="Buka Kasir" onPress={() => setSheetOpen(true)} />}>
      <Card style={styles.openCard}>
        <View style={styles.circle}>
          <Icon name="shop" size={30} color={colors.primary} />
        </View>
        <Text style={styles.title}>Belum bisa berjualan</Text>
        <Text style={[common.muted, styles.centered]}>Buka kasir dulu untuk menerima transaksi.</Text>
        {state.lastCash !== null && (
          <View style={styles.lastCash}>
            <InfoRow label="Kas akhir terakhir" value={rupiah(state.lastCash)} valueStyle={styles.name} />
          </View>
        )}
      </Card>
      {sheetOpen && (
        <OpenShiftSheet
          onClose={() => setSheetOpen(false)}
          onDone={() => {
            setSheetOpen(false);
            load();
          }}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  openCard: { alignItems: 'center', gap: 10, paddingVertical: 24, paddingHorizontal: 16 },
  circle: { width: 72, height: 72, borderRadius: radius.full, backgroundColor: colors.primary50, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: font.title, fontWeight: '800', color: colors.text, textAlign: 'center' },
  centered: { textAlign: 'center' },
  lastCash: { alignSelf: 'stretch', marginTop: 6, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.divider },
  takenCard: { paddingVertical: 16, paddingHorizontal: 16, gap: 12 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  identityText: { flex: 1, gap: 2 },
  name: { fontSize: font.body, fontWeight: '700', color: colors.text },
  hint: { paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.divider },
});
