import { useCallback, useState, type ReactNode } from 'react';
import { Text } from 'react-native';

import { ErrorText } from '../../../components/ErrorText';
import { rupiah } from '../../../helpers/format';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { useAuth } from '../../../helpers/auth';
import { lostAnswer } from '../../../services/api';
import { lastClosingCash } from '../../shift/services/api';
import { useCart } from '../stores/cart-context';
import { Button } from '../../../components/Button';
import { Field } from '../../../components/Field';
import { Card } from '../../../components/Card';
import { Screen } from '../../../components/Screen';
import { common } from '../../../styles/common';
import { toNumber } from '../../../helpers/number';
import { TodaySummary } from '../../dashboard/components/TodaySummary';
import { SHIFT_OPEN } from '../services/rbac';
import { useFocusEffect } from '../../../helpers/useFocusEffect';

type Shift = { id: string };
type Participant = { user_id: string; participant_removed_at?: string | null };
type Page<T> = { data: T[] };

type State =
  | { kind: 'loading' }
  | { kind: 'ready' }
  | { kind: 'open'; suggested: number }
  | { kind: 'blocked'; message: string }
  | { kind: 'error'; message: string };

/** Shows its children only when this cashier may sell, mirroring the web cashier page. */
export function ShiftGate({ children }: { children: ReactNode }) {
  const { session, outlet, request } = useAuth();
  const { setShift } = useCart();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [opening, setOpening] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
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
          : deny({ kind: 'blocked', message: 'Kasir sudah dibuka orang lain. Minta pemiliknya menambahkan kamu.' });
      }
      if (!can(SHIFT_OPEN)) {
        return deny({ kind: 'blocked', message: 'Kasir belum dibuka, dan akunmu tidak boleh membukanya.' });
      }
      const last = await lastClosingCash(request, outlet.id);
      // A re-check must not replace what the cashier already typed.
      setOpening((typed) => typed || (last === null ? '' : String(Math.round(last))));
      deny({ kind: 'open', suggested: last ?? 0 });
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

  const openShift = async () => {
    setBusy(true);
    setError('');
    try {
      await request('/shifts', { method: 'POST', body: { outlet_id: outlet?.id, opening_cash: toNumber(opening) } });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      // The shift may be open after all: look before the cashier tries again.
      if (lostAnswer(e)) await load();
    } finally {
      setBusy(false);
    }
  };

  const reload = () => {
    setState({ kind: 'loading' });
    load();
  };

  if (state.kind === 'loading') return <Loading style={[common.screen, common.center]} />;
  if (state.kind === 'ready') return <>{children}</>;
  if (state.kind === 'error') {
    return (
      <Screen title="Kasir">
        <TodaySummary />
        <ErrorRetry message={state.message} onRetry={reload} />
      </Screen>
    );
  }
  if (state.kind === 'blocked') {
    return (
      <Screen title="Kasir">
        <TodaySummary />
        <Card>
          <Text style={common.message}>{state.message}</Text>
          <Button title="Muat ulang" onPress={reload} />
        </Card>
      </Screen>
    );
  }
  return (
    <Screen title="Kasir">
        <TodaySummary />
      <Card>
        <LoadingOverlay visible={busy} label="Membuka kasir..." />
        <Text accessibilityRole="header" style={[common.title, { textAlign: 'center' }]}>Kasir Belum Dibuka</Text>
        <Text style={[common.muted, { textAlign: 'center' }]}>Buka kasir terlebih dahulu untuk mulai membuat transaksi di {outlet?.name}.</Text>
        {!!state.suggested && <Text style={common.muted}>Kas akhir sebelumnya: {rupiah(state.suggested)}</Text>}
        <Field label="Kas awal (Rp)" keyboardType="number-pad" onChangeText={setOpening} value={opening} />
        {!!error && <ErrorText>{error}</ErrorText>}
        <Button title={busy ? 'Membuka...' : 'Buka Kasir'} disabled={busy || opening === ''} onPress={openShift} />
      </Card>
    </Screen>
  );
}
