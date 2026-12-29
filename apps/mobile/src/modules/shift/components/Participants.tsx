import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '../../../components/Avatar';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { showActions, showConfirm } from '../../../components/ConfirmDialog';
import { Icon } from '../../../components/Icon';
import { PickerModal } from '../../../components/PickerModal';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import { time } from '../../../helpers/format';
import { common } from '../../../styles/common';
import { colors, font, radius } from '../../../styles/theme';
import { SHIFT_UPDATE, USER_READ } from '../services/rbac';

export type Participant = {
  user_id: string;
  user_name: string;
  is_owner: boolean;
  participant_added_at?: string | null;
  participant_removed_at?: string | null;
  transaction_count?: number;
};
type User = { id: string; name: string };

/** Everyone sees who is on shift; only the shift owner manages them, as on the web. */
export function Participants(props: {
  shiftId: string;
  ownerId: string;
  people: Participant[];
  busy: boolean;
  act: (send: () => Promise<unknown>) => Promise<boolean>;
  hideHeader?: boolean;
}) {
  const { shiftId, ownerId, people, busy, act, hideHeader } = props;
  const { session, outlet, request } = useAuth();
  const [users, setUsers] = useState<User[] | null | undefined>();
  const [error, setError] = useState('');
  const manage = session?.userId === ownerId && !!outlet?.permissions.includes(SHIFT_UPDATE);
  const path = `/shifts/${shiftId}/participants`;
  const activeCount = people.filter((p) => !p.participant_removed_at).length;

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
      message: `${p.transaction_count ?? 0} transaksi di shift ini`,
      options: [
        {
          label: 'Serahkan Kasir',
          icon: 'user',
          onPress: () =>
            confirm('Serah Terima', `Serahkan penanggung jawab shift ke ${p.user_name}?`, 'primary', () =>
              request(`/shifts/${shiftId}/handoff`, { method: 'POST', body: { target_user_id: p.user_id } }),
            ),
        },
        {
          label: 'Keluarkan dari Shift',
          tone: 'danger',
          icon: 'ban',
          onPress: () =>
            confirm('Keluarkan', `Keluarkan ${p.user_name} dari kasir bertugas?`, 'danger', () =>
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
    <View style={styles.section}>
      {!hideHeader ? (
        <View style={styles.headerRow}>
          <Text style={styles.sectionTitle}>
            Kasir Bertugas ({activeCount} aktif)
          </Text>
          {manage && outlet?.permissions.includes(USER_READ) && (
            <Button small title="Tambah Kasir" variant="outline" disabled={busy} onPress={openPicker} />
          )}
        </View>
      ) : (
        manage &&
        outlet?.permissions.includes(USER_READ) && (
          <Button title="Tambah Kasir" variant="outline" disabled={busy} onPress={openPicker} />
        )
      )}

      <Card style={styles.card}>
        {!people.length && <Text style={styles.empty}>Belum ada kasir bertugas.</Text>}
        {people.map((p, idx) => {
          const isOwner = p.user_id === ownerId;
          const isSelf = p.user_id === session?.userId;
          const removed = !!p.participant_removed_at;
          const txCount = p.transaction_count ?? 0;

          const metaParts = [
            `${txCount} transaksi`,
            p.participant_added_at ? `Masuk ${time(p.participant_added_at)}` : null,
            removed && p.participant_removed_at ? `Keluar ${time(p.participant_removed_at)}` : null,
          ].filter(Boolean);

          return (
            <View key={p.user_id} style={[styles.row, idx > 0 && styles.rowBorder]}>
              <View style={removed ? { opacity: 0.45 } : undefined}>
                <Avatar name={p.user_name} size={40} round />
              </View>

              <View style={styles.info}>
                <View style={styles.topLine}>
                  <View style={styles.nameRow}>
                    <Text style={[styles.name, removed && styles.nameRemoved]} numberOfLines={1}>
                      {p.user_name}
                    </Text>
                    {isSelf && <Text style={styles.selfBadge}>Anda</Text>}
                  </View>
                  {isOwner ? (
                    <Tag label="Penanggung Jawab" severity="info" />
                  ) : removed ? (
                    <Tag label="Dikeluarkan" severity="danger" />
                  ) : (
                    <Tag label="Aktif" severity="success" />
                  )}
                </View>

                <Text style={styles.meta} numberOfLines={1}>
                  {metaParts.join(' · ')}
                </Text>
              </View>

              {manage && !isOwner && !removed && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Aksi untuk ${p.user_name}`}
                  disabled={busy}
                  onPress={() => actions(p)}
                  hitSlop={8}
                  style={({ pressed }) => [
                    styles.moreBtn,
                    pressed && { opacity: 0.7 },
                    busy && common.disabled,
                  ]}
                >
                  <Icon name="ellipsis" size={14} color={colors.muted} />
                </Pressable>
              )}

              {manage && removed && (
                <Button
                  small
                  title="Kembalikan"
                  variant="outline"
                  disabled={busy}
                  onPress={() => act(() => request(`${path}/${p.user_id}/restore`, { method: 'PATCH' }))}
                />
              )}
            </View>
          );
        })}
      </Card>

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
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  sectionTitle: {
    fontSize: font.caption,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  card: { paddingVertical: 0, paddingHorizontal: 0, gap: 0, overflow: 'hidden' },
  empty: { padding: 16, fontSize: font.label, color: colors.muted, textAlign: 'center' },

  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.divider },

  info: { flex: 1, gap: 4 },
  topLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  nameRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontSize: font.body, fontWeight: '700', color: colors.text, flexShrink: 1 },
  nameRemoved: { color: colors.muted },
  selfBadge: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary600,
    backgroundColor: colors.primary50,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  meta: { fontSize: font.caption, color: colors.muted },

  moreBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    backgroundColor: colors.imageBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
