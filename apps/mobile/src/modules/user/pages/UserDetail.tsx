import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '../../../components/Avatar';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { Icon, type IconName } from '../../../components/Icon';
import { ImageEditBadge } from '../../../components/ImageEditBadge';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { PageTitle } from '../../../components/PageTitle';
import { Screen } from '../../../components/Screen';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import type { UserRoleRow } from '../../../helpers/session';
import { useDelete } from '../../../helpers/useDelete';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { useImageEditor } from '../../../helpers/useImageEditor';
import { common } from '../../../styles/common';
import { colors, font, radius, stats } from '../../../styles/theme';
import { UPLOAD_CREATE } from '../../settings/services/rbac';
import { AssignRoleSheet } from '../components/AssignRoleSheet';
import { DELETE, ROLE_ASSIGN, UPDATE } from '../services/rbac';

type Detail = { name: string; username: string; email: string; avatar?: string | null; is_active: boolean };
type RoleRow = UserRoleRow & { role_id: string; outlet_id: string };

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function UserDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, outlet, request, refreshOutlets } = useAuth();
  const [user, setUser] = useState<Detail | null>(null);
  const [roles, setRoles] = useState<RoleRow[] | null>(null);
  const [error, setError] = useState('');
  const [roleError, setRoleError] = useState('');
  const [assigning, setAssigning] = useState(false);
  const permissions = outlet?.permissions ?? [];
  // Nobody locks themself out from here.
  const self = id === session?.userId;
  const canUpdate = permissions.includes(UPDATE);
  const canAssign = permissions.includes(ROLE_ASSIGN);

  const load = () => {
    setError('');
    request<Detail>(`/users/${id}`)
      .then(setUser)
      .catch((e) => setError(message(e)));
  };
  const loadRoles = () => {
    setRoleError('');
    request<RoleRow[]>(`/rbac/users/${id}/roles`)
      .then(setRoles)
      .catch((e) => setRoleError(message(e)));
  };

  useFocusEffect(
    useCallback(() => {
      load();
      loadRoles();
    }, [id]),
  );

  const image = useImageEditor(`/users/${id}/avatar`, load);
  // Deactivating and revoking are both DELETEs; each reloads what it changed.
  const deactivate = useDelete(load);
  const revoke = useDelete(() => {
    loadRoles();
    if (self) refreshOutlets().catch(() => {});
  });
  const busy = deactivate.deleting || revoke.deleting;

  const accountInfo: { icon: IconName; color: string; bg: string; label: string; value: string }[] = user
    ? [
        { icon: 'user', color: stats.purple, bg: '#f5f3ff', label: 'Username', value: `@${user.username}` },
        { icon: 'globe', color: stats.blue, bg: '#eff6ff', label: 'Email', value: user.email },
      ]
    : [];

  return (
    <View style={common.fill}>
      <Screen
        footer={
          user && (canAssign || canUpdate) ? (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {canAssign && (
                <View style={{ flex: 1 }}>
                  <Button title="Tetapkan Role" variant="outline" onPress={() => setAssigning(true)} />
                </View>
              )}
              {canUpdate && (
                <View style={{ flex: 1 }}>
                  <Button title="Ubah Pengguna" onPress={() => router.push(`/users/edit/${id}`)} />
                </View>
              )}
            </View>
          ) : undefined
        }
      >
        <PageTitle title="Detail Pengguna" />
        {!!error && <ErrorRetry message={`Gagal memuat pengguna. ${error}`} onRetry={load} />}
        {!user && !error && <Loading />}
        {user && (
          <>
            {/* User Identity (no card wrapper, round avatar on right) */}
            <View style={styles.heroSection}>
              <View style={styles.heroTop}>
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={styles.badges}>
                    <Tag label={user.is_active ? 'Aktif' : 'Tidak Aktif'} severity={user.is_active ? 'success' : 'danger'} />
                    {self && <Tag label="Anda" severity="info" />}
                  </View>
                  <Text accessibilityRole="header" style={common.title} numberOfLines={2}>{user.name}</Text>
                  <Text style={common.muted} numberOfLines={1}>@{user.username}</Text>
                </View>
                <ImageEditBadge
                  label="Ganti foto pengguna"
                  busy={image.busy}
                  onPress={canUpdate && permissions.includes(UPLOAD_CREATE) ? () => image.edit('Foto Pengguna', !!user.avatar) : undefined}
                >
                  <Avatar uri={user.avatar} name={user.name} label="Foto pengguna" size={68} round />
                </ImageEditBadge>
              </View>
              {!!image.error &&
                (image.retry ? <ErrorRetry message={image.error} onRetry={image.retry} /> : <ErrorText>{image.error}</ErrorText>)}
            </View>

            {/* Account Info Card */}
            <Card style={styles.sectionCard}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>Informasi Akun</Text>
              {accountInfo.map((item, i) => (
                <View key={item.label} style={[styles.infoRow, i > 0 && styles.rowDivider]}>
                  <View style={[styles.rowIcon, { backgroundColor: item.bg }]}>
                    <Icon name={item.icon} size={16} color={item.color} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={common.muted}>{item.label}</Text>
                    <Text style={common.message} numberOfLines={1}>{item.value}</Text>
                  </View>
                </View>
              ))}
            </Card>

            {/* Roles per Outlet */}
            <View style={common.between}>
              <Text accessibilityRole="header" style={common.bold}>Role per Outlet{roles ? ` (${roles.length})` : ''}</Text>
              {canAssign && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setAssigning(true)}
                  style={({ pressed }) => [styles.addPill, pressed && { opacity: 0.75 }]}
                >
                  <Icon name="plus" size={11} color={colors.primary600} />
                  <Text style={styles.addPillText}>Tetapkan Role</Text>
                </Pressable>
              )}
            </View>
            {!!roleError && <ErrorRetry message={`Gagal memuat role. ${roleError}`} onRetry={loadRoles} />}
            {!roles && !roleError && <Loading />}
            {roles && roles.length === 0 && (
              <EmptyState
                icon="lock"
                title="Belum punya role"
                description="Tetapkan role agar pengguna ini dapat mengakses outlet."
              />
            )}
            {roles && roles.length > 0 && (
              <Card style={styles.sectionCard}>
                {roles.map((row, i) => (
                  <View key={`${row.outlet_id}:${row.role_id}`} style={[styles.infoRow, i > 0 && styles.rowDivider]}>
                    <View style={[styles.rowIcon, { backgroundColor: colors.primary50 }]}>
                      <Icon name="shop" size={16} color={colors.primary600} />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={common.productName} numberOfLines={1}>{row.outlets.name}</Text>
                      <Text style={common.muted} numberOfLines={1}>{row.roles.name}</Text>
                    </View>
                    {canAssign && !self && (
                      <Button
                        small
                        title="Cabut"
                        variant="danger"
                        disabled={busy}
                        onPress={() =>
                          revoke.remove(
                            '/rbac/user-roles',
                            'Cabut Role?',
                            `${row.roles.name} di ${row.outlets.name}.`,
                            undefined,
                            { action: 'Cabut', body: { user_id: id, role_id: row.role_id, outlet_id: row.outlet_id } },
                          )
                        }
                      />
                    )}
                  </View>
                ))}
              </Card>
            )}
            {!!revoke.error && <ErrorText>{revoke.error}</ErrorText>}

            {permissions.includes(DELETE) && !self && user.is_active && (
              <View style={{ marginTop: 8 }}>
                <Button
                  title="Nonaktifkan Pengguna"
                  variant="danger"
                  disabled={busy}
                  onPress={() =>
                    deactivate.remove(
                      `/users/${id}`,
                      'Nonaktifkan Pengguna?',
                      `${user.name} langsung keluar dan tidak bisa masuk lagi.`,
                      undefined,
                      { action: 'Nonaktifkan' },
                    )
                  }
                />
              </View>
            )}
            {!!deactivate.error && <ErrorText>{deactivate.error}</ErrorText>}
          </>
        )}
      </Screen>
      <LoadingOverlay visible={busy || image.saving} label="Menyimpan..." />
      {assigning && (
        <AssignRoleSheet
          userId={id}
          onClose={() => setAssigning(false)}
          onDone={() => {
            setAssigning(false);
            loadRoles();
            if (self) refreshOutlets().catch(() => {});
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  heroSection: { paddingHorizontal: 2, paddingVertical: 4, gap: 10 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },

  sectionCard: { paddingVertical: 14, paddingHorizontal: 14, gap: 4 },
  sectionTitle: {
    fontSize: font.caption,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  rowDivider: { borderTopWidth: 1, borderColor: colors.divider },
  rowIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },

  addPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: radius.full,
    backgroundColor: colors.primary50,
  },
  addPillText: { fontSize: font.caption, fontWeight: '700', color: colors.primary600 },
});
