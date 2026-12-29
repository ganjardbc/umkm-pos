import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { showActions, showConfirm } from '../../../components/ConfirmDialog';
import { Icon } from '../../../components/Icon';
import { PickerModal } from '../../../components/PickerModal';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';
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

  const confirm = (title: string, message: string, tone: 'primary' | 'danger', send: () => Promise<unknown>) =>
    showConfirm({
      title,
      message,
      confirmText: title,
      tone,
      onConfirm: () => {
        act(send);
      },
    });

  const actions = (p: Participant) =>
    showActions({
      title: p.user_name,
      options: [
        {
          label: 'Serahkan Kasir',
          onPress: () =>
            confirm('Serah Terima', `Serahkan kasir ke ${p.user_name}?`, 'primary', () =>
              request(`/shifts/${shiftId}/handoff`, { method: 'POST', body: { target_user_id: p.user_id } }),
            ),
        },
        {
          label: 'Keluarkan dari Shift',
          tone: 'danger',
          onPress: () =>
            confirm('Keluarkan', `Keluarkan ${p.user_name} dari shift?`, 'danger', () =>
              request(`${path}/${p.user_id}`, { method: 'DELETE' }),
            ),
        },
      ],
    });

  const openPicker = async () => {
    setUsers(null);
    setError('');
    try {
      // shortcut: first 100 users of the merchant; add search when a merchant has more.
      const { data } = await request<{ data: User[] }>('/users?page=1&limit=100');
      setUsers(data.filter((u) => !people.some((p) => p.user_id === u.id)));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Card>
      <View style={common.between}>
        <Text style={[common.bold, { flex: 1 }]}>Kasir Bertugas</Text>
        {manage && outlet?.permissions.includes(USER_READ) && <Button small title="Tambah kasir" variant="outline" disabled={busy} onPress={openPicker} />}
      </View>
      {!people.length && <Text style={common.muted}>Belum ada kasir bertugas.</Text>}
      {people.map((p) => (
        <View key={p.user_id} style={[common.between, { minHeight: 44 }]}>
          <Text style={[p.participant_removed_at ? common.muted : common.message, { flex: 1 }]}>
            {p.user_name}
            {p.user_id === ownerId ? ' (pemilik)' : p.participant_removed_at ? ' (dikeluarkan)' : ''}
          </Text>
          {manage && p.user_id !== ownerId && !p.participant_removed_at && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Aksi untuk ${p.user_name}`}
              disabled={busy}
              onPress={() => actions(p)}
              hitSlop={12}
              style={busy && common.disabled}
            >
              <Icon name="ellipsis" color={colors.muted} />
            </Pressable>
          )}
          {manage && !!p.participant_removed_at && (
            <Button small title="Kembalikan" variant="outline" disabled={busy} onPress={() => act(() => request(`${path}/${p.user_id}/restore`, { method: 'PATCH' }))} />
          )}
        </View>
      ))}
      {users !== undefined && (
        <PickerModal
          title="Tambah Kasir"
          avatar
          emptyTitle="Semua kasir sudah bertugas"
          items={users?.map((u) => ({ id: u.id, label: u.name })) ?? null}
          onClose={() => setUsers(undefined)}
          error={error ? { message: error, onRetry: openPicker } : undefined}
          onPick={(userId) => {
            setUsers(undefined);
            act(() => request(path, { method: 'POST', body: { user_id: userId } }));
          }}
        />
      )}
    </Card>
  );
}
