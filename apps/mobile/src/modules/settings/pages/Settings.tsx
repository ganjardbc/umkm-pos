import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../../../helpers/auth';
import { Button } from '../../../components/Button';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { Icon } from '../../../components/Icon';
import { Screen } from '../../../components/Screen';
import { common } from '../../../styles/common';
import { colors, stats } from '../../../styles/theme';
import { SHIFT_READ } from '../../shift/services/rbac';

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

// Mirrors the web's /profile. Its account menus have no mobile screens, so the menu holds what the app has.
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

  useEffect(load, []);

  if (!session || !outlet) return null;

  const menus = [
    { show: session.outlets.length > 1, label: 'Ganti Outlet', description: `Sekarang di ${outlet.name}`, icon: 'sitemap', color: stats.blue, route: '/outlets' },
    { show: outlet.permissions.includes(SHIFT_READ), label: 'Shift', description: 'Catat kas, peserta, dan tutup kasir', icon: 'desktop', color: stats.orange, route: '/shift' },
    { show: true, label: 'Printer', description: 'Hubungkan printer struk', icon: 'print', color: stats.green, route: '/printer' },
  ] as const;

  const confirmSignOut = () =>
    Alert.alert('Keluar dari Akun?', undefined, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Ya, Lanjutkan', style: 'destructive', onPress: signOut },
    ]);

  return (
    <Screen>
      {!!error && <ErrorRetry message={`Gagal memuat profil. ${error}`} onRetry={load} />}
      {!profile && !error && <ActivityIndicator />}
      {profile && (
        <View style={{ gap: 12 }}>
          <View style={common.between}>
            <Text style={[common.title, { flex: 1 }]}>{profile.name}</Text>
            {profile.avatar ? (
              <Image accessibilityLabel="Foto profil" source={{ uri: profile.avatar }} style={[common.avatar, styles.avatar]} />
            ) : (
              <View style={[common.avatar, styles.avatar]}>
                <Text style={common.avatarText}>{profile.name.charAt(0).toUpperCase()}</Text>
              </View>
            )}
          </View>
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
        </View>
      )}
      {menus.filter((menu) => menu.show).map((menu) => (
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
