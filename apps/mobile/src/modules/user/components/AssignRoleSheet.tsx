import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { ChoiceRow } from '../../../components/ChoiceRow';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { Loading } from '../../../components/Loading';
import { Sheet } from '../../../components/Sheet';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';
import { assignable } from '../helpers/form';

type Item = { id: string; name: string; description?: string | null };

/** Gives `userId` a role at one outlet. Mount only while open. */
export function AssignRoleSheet(props: { userId: string; onDone: () => void; onClose: () => void }) {
  const { request } = useAuth();
  const [lists, setLists] = useState<{ outlets: Item[]; roles: Item[] } | null>(null);
  const [outletId, setOutletId] = useState('');
  const [roleId, setRoleId] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    setLoadError('');
    Promise.all([request<{ data: Item[] }>('/outlets?limit=100'), request<{ data: Item[] }>('/rbac/roles?limit=100')])
      .then(([outlets, roles]) => setLists({ outlets: outlets.data, roles: assignable(roles.data) }))
      .catch((e) => setLoadError(e instanceof Error ? e.message : String(e)));
  };

  useEffect(load, []);

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      await request('/rbac/user-roles', { method: 'POST', body: { user_id: props.userId, outlet_id: outletId, role_id: roleId } });
      props.onDone();
    } catch (e) {
      // The same role twice is refused by the API, so trying again is safe.
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <Sheet
      title="Tetapkan Role"
      busy={busy}
      busyLabel="Menyimpan..."
      onClose={props.onClose}
      footer={
        <View style={styles.footerRow}>
          <Button title="Batal" variant="secondary" disabled={busy} onPress={props.onClose} style={styles.flexBtn} />
          <Button title="Simpan" disabled={busy || !outletId || !roleId} onPress={save} style={styles.flexBtn} />
        </View>
      }
    >
      {!!loadError && <ErrorRetry message={loadError} onRetry={load} />}
      {!lists && !loadError && <Loading />}
      {lists && (
        <>
          <Text accessibilityRole="header" style={common.bold}>Outlet</Text>
          {lists.outlets.map((o) => (
            <ChoiceRow key={o.id} checked={o.id === outletId} onPress={() => setOutletId(o.id)}>{o.name}</ChoiceRow>
          ))}
          <Text accessibilityRole="header" style={common.bold}>Role</Text>
          {lists.roles.map((r) => (
            <ChoiceRow key={r.id} checked={r.id === roleId} onPress={() => setRoleId(r.id)} hint={r.description ?? undefined}>{r.name}</ChoiceRow>
          ))}
        </>
      )}
      {!!error && <ErrorText>{error}</ErrorText>}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  footerRow: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
});
