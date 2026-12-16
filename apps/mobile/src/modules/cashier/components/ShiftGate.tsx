import { useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { useAuth } from '../../../helpers/auth';
import { rupiah } from '../helpers/cart';
import { useCart } from '../stores/cart-context';
import { Button } from '../../../components/Button';
import { Field } from '../../../components/Field';
import { common } from '../../../styles/common';
import { toNumber } from '../../../helpers/number';
import { SHIFT_OPEN } from '../services/rbac';

type Shift = { id: string; status: string; closing_cash?: string | number | null };
type Participant = { user_id: string; participant_removed_at?: string | null };
type Page<T> = { data: T[] };

type State =
  | { kind: 'loading' }
  | { kind: 'ready' }
  | { kind: 'open'; suggested: number }
  | { kind: 'blocked'; message: string };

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
      const recent = await request<Page<Shift>>(`/shifts?outlet_id=${outlet.id}&page=1&limit=3`).catch(() => null);
      const last = recent?.data.find((s) => s.status === 'closed' && s.closing_cash != null);
      setOpening(last ? String(Math.round(Number(last.closing_cash))) : '');
      deny({ kind: 'open', suggested: Number(last?.closing_cash ?? 0) });
    } catch (e) {
      deny({ kind: 'blocked', message: e instanceof Error ? e.message : String(e) });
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
    } finally {
      setBusy(false);
    }
  };

  if (state.kind === 'loading') return <ActivityIndicator style={[common.screen, common.center]} />;
  if (state.kind === 'ready') return <>{children}</>;
  if (state.kind === 'blocked') {
    return (
      <View style={[common.appScreen, common.center]}>
        <View style={[common.card, common.productCard]}>
          <Text style={common.message}>{state.message}</Text>
          <Button title="Muat ulang" onPress={load} />
        </View>
      </View>
    );
  }
  return (
    <View style={[common.appScreen, common.center]}>
      <View style={[common.card, common.productCard]}>
        <Text accessibilityRole="header" style={[common.title, { textAlign: 'center' }]}>Kasir Belum Dibuka</Text>
        <Text style={[common.muted, { textAlign: 'center' }]}>
          Buka kasir terlebih dahulu untuk mulai membuat transaksi di {outlet?.name}.
        </Text>
        {!!state.suggested && <Text style={common.muted}>Kas akhir sebelumnya: {rupiah(state.suggested)}</Text>}
        <Field label="Kas awal (Rp)" keyboardType="number-pad" onChangeText={setOpening} value={opening} />
        {!!error && <Text style={common.error}>{error}</Text>}
        <Button title={busy ? 'Membuka...' : 'Buka Kasir'} disabled={busy || opening === ''} onPress={openShift} />
      </View>
    </View>
  );
}
