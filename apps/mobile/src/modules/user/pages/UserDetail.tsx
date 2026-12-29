import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';

import { Avatar } from '../../../components/Avatar';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { ImageEditBadge } from '../../../components/ImageEditBadge';
import { InfoRow } from '../../../components/InfoRow';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { PageTitle } from '../../../components/PageTitle';
import { Screen } from '../../../components/Screen';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import { useDelete } from '../../../helpers/useDelete';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { useImageEditor } from '../../../helpers/useImageEditor';
import type { UserRoleRow } from '../../../helpers/session';
import { common } from '../../../styles/common';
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
            <Card>
              <View style={common.between}>
                <ImageEditBadge label="Ganti foto pengguna" busy={image.busy} onPress={canUpdate && permissions.includes(UPLOAD_CREATE) ? () => image.edit('Foto Pengguna', !!user.avatar) : undefined}>
                  <Avatar uri={user.avatar} name={user.name} label="Foto pengguna" size={72} round />
                </ImageEditBadge>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text accessibilityRole="header" style={common.title}>{user.name}</Text>
                </View>
                <View>
                  <Tag label={user.is_active ? 'Aktif' : 'Tidak Aktif'} severity={user.is_active ? 'success' : 'danger'} />
                </View>
              </View>
              <InfoRow label="Username" value={user.username} />
              <InfoRow label="Email" value={user.email} />
              {!!image.error && (image.retry ? <ErrorRetry message={image.error} onRetry={image.retry} /> : <ErrorText>{image.error}</ErrorText>)}
            </Card>
            <Text accessibilityRole="header" style={common.bold}>Role per outlet</Text>
            {!!roleError && <ErrorRetry message={`Gagal memuat role. ${roleError}`} onRetry={loadRoles} />}
            {!roles && !roleError && <Loading />}
            {roles?.length === 0 && <Text style={common.muted}>Belum punya role, belum bisa masuk.</Text>}
            {roles?.map((row) => (
              <Card key={`${row.outlet_id}:${row.role_id}`}>
                <View style={common.between}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={common.productName}>{row.outlets.name}</Text>
                    <Text style={common.muted}>{row.roles.name}</Text>
                  </View>
                  {canAssign && !self && (
                    <Button
                      small
                      title="Cabut"
                      variant="danger"
                      disabled={busy}
                      onPress={() => revoke.remove('/rbac/user-roles', 'Cabut Role?', `${row.roles.name} di ${row.outlets.name}.`, undefined, { action: 'Cabut', body: { user_id: id, role_id: row.role_id, outlet_id: row.outlet_id } })}
                    />
                  )}
                </View>
              </Card>
            ))}
            {!!revoke.error && <ErrorText>{revoke.error}</ErrorText>}
            {permissions.includes(DELETE) && !self && user.is_active && (
              <Button title="Nonaktifkan Pengguna" variant="danger" disabled={busy} onPress={() => deactivate.remove(`/users/${id}`, 'Nonaktifkan Pengguna?', `${user.name} langsung keluar dan tidak bisa masuk lagi.`, undefined, { action: 'Nonaktifkan' })} />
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
