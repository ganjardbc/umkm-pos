import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { useAuth } from '../../../helpers/auth';
import { useImageEditor } from '../../../helpers/useImageEditor';
import { PROFILE_UPDATE, UPLOAD_CREATE, USER_UPDATE } from '../services/rbac';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { ImageEditBadge } from '../../../components/ImageEditBadge';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { Icon } from '../../../components/Icon';
import { Screen } from '../../../components/Screen';
import { common } from '../../../styles/common';
import { colors, stats } from '../../../styles/theme';
import { READ as MERCHANT_READ } from '../../merchants/services/rbac';
import { SHIFT_READ } from '../../shift/services/rbac';
import { CUSTOMER_READ } from '../../transaction/services/rbac';
import { PRODUCT_READ } from '../../cashier/services/rbac';
import { READ as STOCK_READ } from '../../stock/services/rbac';

type Profile = {
  name: string;
  username: string;
  email: string;
  avatar?: string | null;
  merchants?: { name?: string };
  created_at: string;
  updated_at: string;
};

const dateTime = (value: string) => new Date(value).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });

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
      title: 'Menu',
      items: [
        { show: outlet.permissions.includes(MERCHANT_READ), label: 'Merchant', description: 'Informasi usaha', icon: 'building', color: stats.blue, route: '/merchant' },
        { show: outlet.permissions.includes(SHIFT_READ), label: 'Shift', description: 'Catat kas, peserta, dan tutup kasir', icon: 'desktop', color: stats.orange, route: '/shift' },
        { show: outlet.permissions.includes(PRODUCT_READ), label: 'Produk', description: 'Lihat produk dan sesuaikan stok', icon: 'box', color: stats.purple, route: '/products' },
        // The list comes from the products endpoint, so it needs both.
        { show: outlet.permissions.includes(STOCK_READ) && outlet.permissions.includes(PRODUCT_READ), label: 'Stok', description: 'Cek dan sesuaikan stok', icon: 'box', color: stats.blue, route: '/stock' },
        { show: outlet.permissions.includes(CUSTOMER_READ), label: 'Pelanggan', description: 'Daftar dan riwayat belanja', icon: 'users', color: stats.green, route: '/customers' },
      ],
    },
    {
      title: 'Pengaturan',
      items: [
        { show: true, label: 'Printer', description: 'Hubungkan printer struk', icon: 'print', color: stats.green, route: '/printer' },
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
              {profile.avatar ? (
                <Image accessibilityLabel="Foto profil" source={{ uri: profile.avatar }} style={[common.avatar, styles.avatar]} />
              ) : (
                <View style={[common.avatar, styles.avatar]}>
                  <Text style={common.avatarText}>{profile.name.charAt(0).toUpperCase()}</Text>
                </View>
              )}
            </ImageEditBadge>
          </View>
          <LoadingOverlay visible={image.saving} label="Menyimpan..." />
          {!!image.error &&
            (image.retry ? (
              <ErrorRetry message={image.error} onRetry={image.retry} />
            ) : (
              <Text accessibilityLiveRegion="polite" style={common.error}>{image.error}</Text>
            ))}
          <View style={[common.divided, styles.grid]}>
            {[
              ['Nama Pengguna', profile.username],
              ['Nama Lengkap', profile.name],
              ['Email', profile.email],
              ['Merchant', profile.merchants?.name ?? '-'],
              ['Dibuat Pada', dateTime(profile.created_at)],
              ['Diperbarui Pada', dateTime(profile.updated_at)],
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
              <Pressable
                key={menu.route}
                accessibilityRole="button"
                onPress={() => router.push(menu.route)}
                style={[common.card, styles.menu]}
              >
                <Icon name={menu.icon} color={menu.color} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={common.productName}>{menu.label}</Text>
                  <Text style={common.muted}>{menu.description}</Text>
                </View>
                <Icon name="chevronRight" size={12} color={colors.muted} />
              </Pressable>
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
  avatar: { width: 56, height: 56, borderRadius: 28 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  field: { width: '50%', gap: 2, paddingRight: 8 },
  menu: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 16 },
});
