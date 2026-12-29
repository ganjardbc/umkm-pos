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
import { rupiah } from '../../../helpers/format';
import { useDelete } from '../../../helpers/useDelete';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { useImageEditor } from '../../../helpers/useImageEditor';
import { common } from '../../../styles/common';
import { UPLOAD_CREATE } from '../../settings/services/rbac';
import { QrSheet } from '../components/QrSheet';
import { TableSheet, type Table } from '../components/TableSheet';
import { DELETE, UPDATE } from '../services/rbac';

type Detail = {
  name: string;
  location?: string | null;
  logo?: string | null;
  guest_session_secret?: string | null;
  is_active: boolean;
  shift_required?: boolean;
  cash_out_daily_limit?: string | number | null;
  auto_close_time?: string | null;
};

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function OutletDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, outlet, request, refreshOutlets } = useAuth();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [tables, setTables] = useState<Table[] | null>(null);
  const [error, setError] = useState('');
  const [tableError, setTableError] = useState('');
  // null = closed, {} = adding.
  const [editing, setEditing] = useState<{ table?: Table } | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const permissions = outlet?.permissions ?? [];
  const canUpdate = permissions.includes(UPDATE);
  // The active outlet cannot be deleted from under the session.
  const canDelete = permissions.includes(DELETE) && id !== outlet?.id;
  const assigned = !!session?.outlets.some((o) => o.id === id);

  const load = () => {
    setError('');
    request<Detail>(`/outlets/${id}`)
      .then(setDetail)
      .catch((e) => setError(message(e)));
  };
  const loadTables = () => {
    setTableError('');
    request<Table[]>(`/outlets/${id}/tables`)
      .then(setTables)
      .catch((e) => setTableError(message(e)));
  };

  useFocusEffect(
    useCallback(() => {
      load();
      loadTables();
    }, [id]),
  );

  const image = useImageEditor(`/outlets/${id}/image`, load);
  const { remove, deleting, error: deleteError } = useDelete(async () => {
    await refreshOutlets().catch(() => {});
    router.back();
  });
  const canEditLogo = canUpdate && permissions.includes(UPLOAD_CREATE);

  return (
    <View style={common.fill}>
      <Screen
        footer={
          detail ? (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Button title="QR Katalog" variant="outline" onPress={() => setQrOpen(true)} />
              </View>
              {canUpdate && (
                <View style={{ flex: 1 }}>
                  <Button title="Ubah Outlet" onPress={() => router.push(`/outlet/edit/${id}`)} />
                </View>
              )}
            </View>
          ) : undefined
        }
      >
        <PageTitle title="Detail Outlet" />
        {!!error && <ErrorRetry message={`Gagal memuat outlet. ${error}`} onRetry={load} />}
        {!detail && !error && <Loading />}
        {detail && (
          <>
            <Card>
              <View style={common.between}>
                <ImageEditBadge label="Ganti logo outlet" busy={image.busy} onPress={canEditLogo ? () => image.edit('Logo Outlet', !!detail.logo) : undefined}>
                  <Avatar uri={detail.logo} name={detail.name} label="Logo outlet" size={72} />
                </ImageEditBadge>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text accessibilityRole="header" style={common.title}>{detail.name}</Text>
                  <Text style={common.muted}>{detail.location || '-'}</Text>
                </View>
                <View>
                  <Tag label={detail.is_active ? 'Aktif' : 'Tidak Aktif'} severity={detail.is_active ? 'success' : 'danger'} />
                </View>
              </View>
              <InfoRow label="Kode rahasia pelanggan" value={detail.guest_session_secret || '-'} />
              <InfoRow label="Buka/tutup kasir" value={detail.shift_required !== false ? 'Wajib' : 'Tidak dipakai'} />
              <InfoRow label="Batas kas keluar harian" value={detail.cash_out_daily_limit == null ? 'Tanpa batas' : rupiah(detail.cash_out_daily_limit)} />
              <InfoRow label="Tutup otomatis" value={detail.auto_close_time || 'Mati'} />
              {!assigned && <Text style={common.muted}>Outlet ini belum ada di daftar outlet Anda. Tetapkan role lewat menu Pengguna.</Text>}
              {!!image.error && (image.retry ? <ErrorRetry message={image.error} onRetry={image.retry} /> : <ErrorText>{image.error}</ErrorText>)}
            </Card>
            <Text accessibilityRole="header" style={common.bold}>Meja{tables ? ` (${tables.length})` : ''}</Text>
            {canUpdate && <Button title="Tambah Meja" variant="outline" onPress={() => setEditing({})} />}
            {!!tableError && <ErrorRetry message={`Gagal memuat meja. ${tableError}`} onRetry={loadTables} />}
            {!tables && !tableError && <Loading />}
            {tables?.map((table) => (
              <Card key={table.id} onPress={canUpdate ? () => setEditing({ table }) : undefined}>
                <View style={common.between}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={common.productName}>{table.name}</Text>
                    <Text style={common.muted}>{table.code}{table.capacity ? ` · ${table.capacity} kursi` : ''}</Text>
                  </View>
                  <View>
                    <Tag label={table.is_active ? 'Aktif' : 'Tidak Aktif'} severity={table.is_active ? 'success' : 'danger'} />
                  </View>
                </View>
              </Card>
            ))}
            {canDelete && (
              <Button title="Hapus Outlet" variant="danger" disabled={deleting} onPress={() => remove(`/outlets/${id}`, 'Hapus Outlet?', `${detail.name}. Stok, riwayat stok, riwayat kasir, meja, dan akses pengguna di outlet ini ikut terhapus.`, 'Outlet yang punya transaksi tidak bisa dihapus. Nonaktifkan lewat Ubah Outlet.')} />
            )}
            {!!deleteError && <ErrorText>{deleteError}</ErrorText>}
          </>
        )}
      </Screen>
      <LoadingOverlay visible={deleting || image.saving} label={deleting ? 'Menghapus...' : 'Menyimpan...'} />
      {editing && (
        <TableSheet
          outletId={id}
          table={editing.table}
          onClose={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            loadTables();
          }}
        />
      )}
      {qrOpen && detail && (
        <QrSheet
          outletId={id}
          outletName={detail.name}
          guestSessionSecret={detail.guest_session_secret}
          onClose={() => setQrOpen(false)}
        />
      )}
    </View>
  );
}
