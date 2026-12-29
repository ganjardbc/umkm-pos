import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { ErrorText } from '../../../components/ErrorText';
import { Avatar } from '../../../components/Avatar';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { useAuth } from '../../../helpers/auth';
import { useImageEditor } from '../../../helpers/useImageEditor';
import { ACCOUNT_DEACTIVATE, EMAIL_UPDATE, PASSWORD_UPDATE, PROFILE_UPDATE, UPLOAD_CREATE, USER_UPDATE } from '../services/rbac';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { ImageEditBadge } from '../../../components/ImageEditBadge';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { Icon } from '../../../components/Icon';
import { Screen } from '../../../components/Screen';
import { common } from '../../../styles/common';
import { colors, stats } from '../../../styles/theme';
import { CUSTOMER_READ } from '../../transaction/services/rbac';
import { CATEGORY_READ, PRODUCT_READ } from '../../cashier/services/rbac';
import { STOCK_READ } from '../../dashboard/services/rbac';
import { READ as MERCHANT_READ } from '../../merchants/services/rbac';
import { READ as OUTLET_READ } from '../../outlet/services/rbac';
import { EXPORT as REPORT_EXPORT, READ as REPORT_READ } from '../../reports/services/rbac';
import { SHIFT_READ } from '../../shift/services/rbac';
import { READ as USER_READ } from '../../user/services/rbac';
import { useFocusEffect } from '../../../helpers/useFocusEffect';

type Profile = {
  name: string;
  username: string;
  email: string;
  avatar?: string | null;
};


// Mirrors the web's /profile. The menu holds the screens the app has.
export default function Menu() {
  const { session, outlet, request, signOut } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    request<Profile>('/auth/profile')
      .then(setProfile)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  };

  useFocusEffect(useCallback(load, []));

  const image = useImageEditor(`/users/${session?.userId}/avatar`, load);

  if (!session || !outlet) return null;

  // The API has no self-service endpoint: changing your own photo needs user.update.
  const canEditPhoto = outlet.permissions.includes(USER_UPDATE) && outlet.permissions.includes(UPLOAD_CREATE);

  const groups = [
    {
      title: 'Katalog',
      items: [
        { show: outlet.permissions.includes(PRODUCT_READ), label: 'Produk', description: 'Kelola produk, harga, dan stok', icon: 'box', color: stats.purple, route: '/products' },
        { show: outlet.permissions.includes(CATEGORY_READ), label: 'Kategori', description: 'Kelompokkan produk', icon: 'sitemap', color: stats.purple, route: '/categories' },
        { show: outlet.permissions.includes(STOCK_READ), label: 'Stok', description: 'Inventori, riwayat, dan opname', icon: 'building', color: stats.green, route: '/stock' },
      ],
    },
    {
      title: 'Operasional',
      items: [
        { show: outlet.permissions.includes(CUSTOMER_READ), label: 'Pelanggan', description: 'Cari dan tambah pelanggan', icon: 'users', color: stats.green, route: '/customers' },
      ],
    },
    {
      title: 'Laporan',
      items: [
        { show: outlet.permissions.includes(REPORT_READ), label: 'Laporan Penjualan', description: 'Penjualan harian dan produk terlaris', icon: 'bars', color: stats.purple, route: '/reports/sales' },
        { show: outlet.permissions.includes(REPORT_READ), label: 'Laporan Outlet', description: 'Perbandingan pendapatan antar outlet', icon: 'sitemap', color: stats.green, route: '/reports/outlets' },
        { show: outlet.permissions.includes(SHIFT_READ), label: 'Laporan Shift Harian', description: 'Rekap kas dan shift per tanggal', icon: 'clock', color: stats.orange, route: '/reports/shift-daily' },
        { show: outlet.permissions.includes(REPORT_EXPORT), label: 'Export Laporan', description: 'Unduh laporan XLSX dan CSV', icon: 'list', color: stats.blue, route: '/reports/exports' },
      ],
    },
    {
      title: 'Pengaturan',
      items: [
        { show: outlet.permissions.includes(MERCHANT_READ), label: 'Merchant', description: 'Profil dan logo usaha', icon: 'building', color: stats.purple, route: '/merchant' },
        { show: outlet.permissions.includes(OUTLET_READ), label: 'Outlet', description: 'Cabang dan meja', icon: 'sitemap', color: stats.green, route: '/outlet' },
        { show: outlet.permissions.includes(USER_READ), label: 'Pengguna', description: 'Akun staf dan role', icon: 'users', color: stats.purple, route: '/users' },
        { show: true, label: 'Printer', description: 'Hubungkan printer struk', icon: 'print', color: stats.green, route: '/printer' },
      ],
    },
    {
      title: 'Akun',
      items: [
        { show: outlet.permissions.includes(PASSWORD_UPDATE), label: 'Kata Sandi', description: 'Ganti kata sandi', icon: 'lock', color: stats.purple, route: '/profile/password' },
        { show: outlet.permissions.includes(PASSWORD_UPDATE), label: 'PIN Persetujuan', description: 'Untuk pembatalan transaksi', icon: 'lockOpen', color: stats.green, route: '/profile/pin' },
        { show: outlet.permissions.includes(EMAIL_UPDATE), label: 'Email', description: 'Ganti email masuk', icon: 'globe', color: stats.purple, route: '/profile/email' },
        { show: outlet.permissions.includes(ACCOUNT_DEACTIVATE), label: 'Nonaktifkan Akun', description: 'Tutup akses akun ini', icon: 'ban', color: stats.green, route: '/profile/deactivate' },
      ],
    },
  ] as const;

  const confirmSignOut = () =>
    Alert.alert('Keluar dari Akun?', undefined, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Ya, Lanjutkan', style: 'destructive', onPress: signOut },
    ]);

  return (
    <Screen title="Lainnya">
      {!!error && <ErrorRetry message={`Gagal memuat profil. ${error}`} onRetry={load} />}
      {!profile && !error && <Loading />}
      {profile && (
        <Card>
          <View style={common.between}>
            <View style={{ flex: 1, gap: 8 }}>
              <Text style={common.title}>{profile.name}</Text>
              {outlet.permissions.includes(PROFILE_UPDATE) && (
                <Button small variant="secondary" title="Edit Profil" onPress={() => router.push('/profile/edit')} />
              )}
            </View>
            <ImageEditBadge label="Ganti foto profil" busy={image.busy} onPress={canEditPhoto ? () => image.edit('Foto Profil', !!profile.avatar) : undefined}>
              <Avatar uri={profile.avatar} name={profile.name} label="Foto profil" size={56} round />
            </ImageEditBadge>
          </View>
          <LoadingOverlay visible={image.saving} label="Menyimpan..." />
          {!!image.error &&
            (image.retry ? (
              <ErrorRetry message={image.error} onRetry={image.retry} />
            ) : (
              <ErrorText>{image.error}</ErrorText>
            ))}
          <View style={[common.divided, styles.grid]}>
            {[
              ['Nama Pengguna', profile.username],
              ['Email', profile.email],
            ].map(([label, value]) => (
              <View key={label} style={styles.field}>
                <Text style={common.muted}>{label}</Text>
                <Text style={common.message}>{value}</Text>
              </View>
            ))}
          </View>
        </Card>
      )}
      {groups.map((group) => {
        const items = group.items.filter((menu) => menu.show);
        if (!items.length) return null;
        return (
          <View key={group.title} style={{ gap: 12 }}>
            <Text accessibilityRole="header" style={common.bold}>{group.title}</Text>
            {items.map((menu) => (
              <Card key={menu.route} onPress={() => router.push(menu.route)} style={styles.menu}>
                <Icon name={menu.icon} color={menu.color} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={common.productName}>{menu.label}</Text>
                  <Text style={common.muted}>{menu.description}</Text>
                </View>
                <Icon name="chevronRight" size={12} color={colors.muted} />
              </Card>
            ))}
          </View>
        );
      })}
      <View style={styles.separator} />
      <Button title="Keluar" variant="secondary" onPress={confirmSignOut} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  separator: { height: 1, backgroundColor: colors.divider },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  field: { width: '50%', gap: 2, paddingRight: 8 },
  menu: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 16 },
});
