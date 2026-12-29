import { useCallback, useState, type ReactNode } from 'react';

import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { Loading } from '../../../components/Loading';
import { Screen } from '../../../components/Screen';
import { useAuth } from '../../../helpers/auth';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { common } from '../../../styles/common';
import { OpenShiftSheet } from '../../shift/components/OpenShiftSheet';
import { SHIFT_OPEN } from '../services/rbac';
import { useCart } from '../stores/cart-context';

type Shift = { id: string };
type Participant = { user_id: string; participant_removed_at?: string | null };
type Page<T> = { data: T[] };

type State =
  | { kind: 'loading' }
  | { kind: 'ready' }
  | { kind: 'open' }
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
          : deny({ kind: 'blocked', message: 'Kasir sudah dibuka orang lain. Minta penanggung jawab menambahkan Anda.' });
      }
      if (!can(SHIFT_OPEN)) {
        return deny({ kind: 'blocked', message: 'Kasir belum dibuka, dan akun Anda tidak memiliki akses untuk membukanya.' });
      }
      deny({ kind: 'open' });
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
    <Screen inTab title="Kasir">
      <EmptyState
        icon="lock"
        title="Kasir belum dibuka"
        description="Buka kasir untuk mulai menerima transaksi."
        action={{ title: 'Buka Kasir', onPress: () => setSheetOpen(true) }}
      />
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
