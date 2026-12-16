import { useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { useAuth } from '../../../helpers/auth';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { PickerModal } from '../../../components/PickerModal';
import { common } from '../../../styles/common';
import { SHIFT_UPDATE, USER_READ } from '../services/rbac';

export type Participant = {
  user_id: string;
  user_name: string;
  is_owner: boolean;
  participant_removed_at?: string | null;
};
type User = { id: string; name: string };

/** Everyone sees who is on shift; only the shift owner manages them, as on the web. */
export function Participants(props: {
  shiftId: string;
  ownerId: string;
  people: Participant[];
  busy: boolean;
  act: (send: () => Promise<unknown>) => Promise<boolean>;
}) {
  const { shiftId, ownerId, people, busy, act } = props;
  const { session, outlet, request } = useAuth();
  const [users, setUsers] = useState<User[] | null | undefined>();
  const [error, setError] = useState('');
  const manage = session?.userId === ownerId && !!outlet?.permissions.includes(SHIFT_UPDATE);
  const path = `/shifts/${shiftId}/participants`;

  const confirm = (title: string, message: string, send: () => Promise<unknown>) =>
    Alert.alert(title, message, [
      { text: 'Batal', style: 'cancel' },
      { text: title, onPress: () => act(send) },
    ]);

  const openPicker = async () => {
    setUsers(null);
    setError('');
    try {
      // shortcut: first 100 users of the merchant; add search when a merchant has more.
      const { data } = await request<{ data: User[] }>('/users?page=1&limit=100');
      setUsers(data.filter((u) => !people.some((p) => p.user_id === u.id)));
    } catch (e) {
      setUsers(undefined);
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Card>
      <Text style={common.label}>Kasir bertugas</Text>
      {people.map((p) => (
        <View key={p.user_id} style={common.between}>
          <Text style={[p.participant_removed_at ? common.muted : common.message, { flex: 1 }]}>
            {p.user_name}
            {p.user_id === ownerId ? ' (pemilik)' : p.participant_removed_at ? ' (dikeluarkan)' : ''}
          </Text>
          {manage && p.user_id !== ownerId && !p.participant_removed_at && (
            <>
              <Button
                small
                title="Serahkan"
                variant="outline"
                disabled={busy}
                onPress={() =>
                  confirm('Serah terima', `Serahkan kasir ke ${p.user_name}?`, () =>
                    request(`/shifts/${shiftId}/handoff`, { method: 'POST', body: { target_user_id: p.user_id } }),
                  )
                }
              />
              <Button
                small
                title="Keluarkan"
                variant="danger"
                disabled={busy}
                onPress={() => confirm('Keluarkan', `Keluarkan ${p.user_name} dari shift?`, () => request(`${path}/${p.user_id}`, { method: 'DELETE' }))}
              />
            </>
          )}
          {manage && !!p.participant_removed_at && (
            <Button small title="Kembalikan" variant="outline" disabled={busy} onPress={() => act(() => request(`${path}/${p.user_id}/restore`, { method: 'PATCH' }))} />
          )}
        </View>
      ))}
      {manage && outlet?.permissions.includes(USER_READ) && <Button title="Tambah kasir" variant="outline" disabled={busy} onPress={openPicker} />}
      {!!error && <Text style={common.error}>{error}</Text>}
      {users !== undefined && (
        <PickerModal
          title="Tambah kasir"
          confirmTitle="Tambahkan"
          items={users?.map((u) => ({ id: u.id, label: u.name })) ?? null}
          onClose={() => setUsers(undefined)}
          onPick={(userId) => {
            setUsers(undefined);
            act(() => request(path, { method: 'POST', body: { user_id: userId } }));
          }}
        />
      )}
    </Card>
  );
}
