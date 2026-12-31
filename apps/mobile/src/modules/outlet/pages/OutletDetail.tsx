import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AlertInfo } from '../../../components/AlertInfo';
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
import { rupiah } from '../../../helpers/format';
import { useDelete } from '../../../helpers/useDelete';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { useImageEditor } from '../../../helpers/useImageEditor';
import { common } from '../../../styles/common';
import { colors, font, radius, stats } from '../../../styles/theme';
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
  cash_session_required?: boolean;
  order_tracking_enabled?: boolean;
  cash_out_daily_limit?: string | number | null;
  auto_close_time?: string | null;
};

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function OutletDetail() {
  const { id, qr } = useLocalSearchParams<{ id: string; qr?: string }>();
  const { session, outlet, request, refreshOutlets } = useAuth();
  const [detail, setDetail] = useState<Detail | null>(null);
  const [tables, setTables] = useState<Table[] | null>(null);
  const [error, setError] = useState('');
  const [tableError, setTableError] = useState('');
  // null = closed, {} = adding.
  const [editing, setEditing] = useState<{ table?: Table } | null>(null);
  const [qrOpen, setQrOpen] = useState(qr === '1');
  const permissions = outlet?.permissions ?? [];
  const canUpdate = permissions.includes(UPDATE);
  const isCurrent = id === outlet?.id;
  // The active outlet cannot be deleted from under the session.
  const canDelete = permissions.includes(DELETE) && !isCurrent;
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
  const activeTables = tables?.filter((t) => t.is_active).length ?? 0;

  const settings: { icon: IconName; color: string; bg: string; label: string; value: string }[] = detail
    ? [
        {
          icon: 'clock',
          color: stats.blue,
          bg: '#eff6ff',
          label: 'Buka/Tutup Kasir',
          value: detail.cash_session_required !== false ? 'Wajib' : 'Tidak dipakai',
        },
        {
          icon: 'list',
          color: stats.orange,
          bg: '#fff7ed',
          label: 'Lacak Pesanan',
          value: detail.order_tracking_enabled !== false ? 'Aktif' : 'Nonaktif',
        },
        {
          icon: 'wallet',
          color: stats.green,
          bg: '#f0fdf4',
          label: 'Batas Kas Keluar Harian',
          value: detail.cash_out_daily_limit == null ? 'Tanpa batas' : rupiah(detail.cash_out_daily_limit),
        },
        {
          icon: 'powerOff',
          color: stats.purple,
          bg: '#f5f3ff',
          label: 'Tutup Otomatis',
          value: detail.auto_close_time || 'Mati',
        },
      ]
    : [];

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
            {/* Outlet Identity */}
            <View style={styles.heroSection}>
              <View style={styles.heroTop}>
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={styles.badges}>
                    <Tag label={detail.is_active ? 'Aktif' : 'Tidak Aktif'} severity={detail.is_active ? 'success' : 'danger'} />
                    {isCurrent && <Tag label="Sedang Dipakai" severity="info" />}
                  </View>
                  <Text accessibilityRole="header" style={common.title} numberOfLines={2}>{detail.name}</Text>
                  <Text style={common.muted} numberOfLines={2}>{detail.location || 'Lokasi belum diatur'}</Text>
                </View>
                <ImageEditBadge
                  label="Ganti logo outlet"
                  busy={image.busy}
                  onPress={canEditLogo ? () => image.edit('Logo Outlet', !!detail.logo) : undefined}
                >
                  <Avatar uri={detail.logo} name={detail.name} label="Logo outlet" size={68} />
                </ImageEditBadge>
              </View>

              {!!image.error &&
                (image.retry ? <ErrorRetry message={image.error} onRetry={image.retry} /> : <ErrorText>{image.error}</ErrorText>)}
            </View>

            {!assigned && (
              <AlertInfo
                severity="info"
                icon="info"
                description="Outlet ini belum ada di daftar akses Anda. Tetapkan role terlebih dulu lewat menu Pengguna."
              />
            )}

            {/* Quick Highlights: Secret Code + Table Count */}
            <View style={styles.highlightRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Lihat QR dan kode rahasia"
                onPress={() => setQrOpen(true)}
                style={({ pressed }) => [styles.highlightCard, styles.highlightAccent, pressed && { opacity: 0.85 }]}
              >
                <View style={common.between}>
                  <View style={[styles.miniIcon, { backgroundColor: colors.primary50 }]}>
                    <Icon name="qrcode" size={16} color={colors.primary600} />
                  </View>
                  <Icon name="chevronRight" size={11} color={colors.primary600} />
                </View>
                <Text style={common.muted}>Kode Rahasia</Text>
                <Text style={styles.secretValue} numberOfLines={1}>
                  {detail.guest_session_secret || 'Belum diatur'}
                </Text>
              </Pressable>

              <View style={styles.highlightCard}>
                <View style={[styles.miniIcon, { backgroundColor: '#eff6ff' }]}>
                  <Icon name="sitemap" size={16} color={stats.blue} />
                </View>
                <Text style={common.muted}>Meja Aktif</Text>
                <Text style={styles.statValue}>
                  {tables ? `${activeTables} / ${tables.length}` : '—'}
                </Text>
              </View>
            </View>

            {/* Operational Settings */}
            <Card style={styles.sectionCard}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>Pengaturan Operasional</Text>
              {settings.map((item, i) => (
                <View key={item.label} style={[styles.settingRow, i > 0 && styles.rowDivider]}>
                  <View style={[styles.settingIcon, { backgroundColor: item.bg }]}>
                    <Icon name={item.icon} size={16} color={item.color} />
                  </View>
                  <Text style={[common.message, { flex: 1 }]}>{item.label}</Text>
                  <Text style={common.value}>{item.value}</Text>
                </View>
              ))}
            </Card>

            {/* Tables Section */}
            <View style={common.between}>
              <Text accessibilityRole="header" style={common.bold}>Meja{tables ? ` (${tables.length})` : ''}</Text>
              {canUpdate && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setEditing({})}
                  style={({ pressed }) => [styles.addPill, pressed && { opacity: 0.75 }]}
                >
                  <Icon name="plus" size={11} color={colors.primary600} />
                  <Text style={styles.addPillText}>Tambah Meja</Text>
                </Pressable>
              )}
            </View>
            {!!tableError && <ErrorRetry message={`Gagal memuat meja. ${tableError}`} onRetry={loadTables} />}
            {!tables && !tableError && <Loading />}
            {tables && tables.length === 0 && (
              <EmptyState
                icon="sitemap"
                title="Belum ada meja"
                description="Tambahkan meja agar pelanggan bisa memesan lewat QR."
              />
            )}
            {tables && tables.length > 0 && (
              <View style={styles.tableGrid}>
                {tables.map((table) => (
                  <Pressable
                    key={table.id}
                    accessibilityRole="button"
                    disabled={!canUpdate}
                    onPress={() => setEditing({ table })}
                    style={({ pressed }) => [styles.tableTile, pressed && canUpdate && { opacity: 0.8 }]}
                  >
                    <View style={common.between}>
                      <View style={styles.tableCodeBadge}>
                        <Text style={styles.tableCodeText} numberOfLines={1}>{table.code}</Text>
                      </View>
                      <View
                        style={[
                          styles.statusDot,
                          { backgroundColor: table.is_active ? colors.success : colors.danger },
                        ]}
                      />
                    </View>
                    <Text style={common.productName} numberOfLines={1}>{table.name}</Text>
                    <Text style={common.muted} numberOfLines={1}>
                      {table.capacity ? `${table.capacity} kursi` : 'Tanpa kapasitas'}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}

            {canDelete && (
              <View style={{ marginTop: 8 }}>
                <Button
                  title="Hapus Outlet"
                  variant="danger"
                  disabled={deleting}
                  onPress={() =>
                    remove(
                      `/outlets/${id}`,
                      'Hapus Outlet?',
                      `${detail.name}. Stok, riwayat stok, riwayat kasir, meja, dan akses pengguna di outlet ini ikut terhapus.`,
                      'Outlet yang punya transaksi tidak bisa dihapus. Nonaktifkan lewat Ubah Outlet.',
                    )
                  }
                />
              </View>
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

const styles = StyleSheet.create({
  heroSection: { paddingHorizontal: 2, paddingVertical: 4, gap: 12 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },

  highlightRow: { flexDirection: 'row', gap: 10 },
  highlightCard: {
    flex: 1,
    gap: 6,
    padding: 14,
    borderRadius: radius.xl,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.divider,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  highlightAccent: { borderColor: colors.primary50, backgroundColor: colors.primary25 },
  miniIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  secretValue: { fontSize: font.lead, fontWeight: '700', color: colors.text, letterSpacing: 0.5 },
  statValue: { fontSize: font.lead, fontWeight: '700', color: colors.text },

  sectionCard: { paddingVertical: 14, paddingHorizontal: 14, gap: 4 },
  sectionTitle: {
    fontSize: font.caption,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  rowDivider: { borderTopWidth: 1, borderColor: colors.divider },
  settingIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },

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

  tableGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tableTile: {
    width: '48.4%',
    gap: 6,
    padding: 12,
    borderRadius: radius.xl,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.divider,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  tableCodeBadge: {
    maxWidth: '75%',
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: radius.md,
    backgroundColor: colors.imageBg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  tableCodeText: { fontSize: font.caption, fontWeight: '700', color: colors.muted },
  statusDot: { width: 8, height: 8, borderRadius: radius.full },
});
