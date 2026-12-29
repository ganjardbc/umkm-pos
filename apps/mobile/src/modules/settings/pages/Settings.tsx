import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '../../../components/Avatar';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { Icon, type IconName } from '../../../components/Icon';
import { ImageEditBadge } from '../../../components/ImageEditBadge';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { Screen } from '../../../components/Screen';
import { useAuth } from '../../../helpers/auth';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { useImageEditor } from '../../../helpers/useImageEditor';
import { common } from '../../../styles/common';
import { colors, font, radius, stats } from '../../../styles/theme';
import {
  ACCOUNT_DEACTIVATE,
  EMAIL_UPDATE,
  PASSWORD_UPDATE,
  PROFILE_UPDATE,
  UPLOAD_CREATE,
  USER_UPDATE,
} from '../services/rbac';

type Profile = {
  name: string;
  username: string;
  email: string;
  avatar?: string | null;
};

type AccountItem = {
  show: boolean;
  label: string;
  description: string;
  icon: IconName;
  color: string;
  bg: string;
  route: string;
  danger?: boolean;
};

// User profile and account settings only; business menus live on Home.
export default function Account() {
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

  const allItems: AccountItem[] = [
    {
      show: outlet.permissions.includes(PASSWORD_UPDATE),
      label: 'Kata Sandi',
      description: 'Ganti kata sandi masuk',
      icon: 'lock',
      color: stats.purple,
      bg: '#f5f3ff',
      route: '/profile/password',
    },
    {
      show: outlet.permissions.includes(PASSWORD_UPDATE),
      label: 'PIN Persetujuan',
      description: 'Untuk pembatalan transaksi',
      icon: 'lockOpen',
      color: stats.green,
      bg: '#f0fdf4',
      route: '/profile/pin',
    },
    {
      show: outlet.permissions.includes(EMAIL_UPDATE),
      label: 'Email',
      description: 'Ganti alamat email masuk',
      icon: 'globe',
      color: stats.blue,
      bg: '#eff6ff',
      route: '/profile/email',
    },
    {
      show: outlet.permissions.includes(ACCOUNT_DEACTIVATE),
      label: 'Nonaktifkan Akun',
      description: 'Tutup akses akun ini',
      icon: 'ban',
      color: stats.red,
      bg: '#fef2f2',
      route: '/profile/deactivate',
      danger: true,
    },
  ];
  const items = allItems.filter((item) => item.show);

  const confirmSignOut = () =>
    Alert.alert('Keluar dari Akun?', undefined, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Ya, Lanjutkan', style: 'destructive', onPress: signOut },
    ]);

  return (
    <Screen title="Akun">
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
            <ImageEditBadge
              label="Ganti foto profil"
              busy={image.busy}
              onPress={canEditPhoto ? () => image.edit('Foto Profil', !!profile.avatar) : undefined}
            >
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

      {items.length > 0 && (
        <Card style={styles.listCard}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>Keamanan & Akun</Text>
          {items.map((item, i) => (
            <Pressable
              key={item.route}
              accessibilityRole="button"
              onPress={() => router.push(item.route as never)}
              style={({ pressed }) => [
                styles.row,
                i > 0 && styles.rowDivider,
                pressed && { opacity: 0.7 },
              ]}
            >
              <View style={[styles.rowIcon, { backgroundColor: item.bg }]}>
                <Icon name={item.icon} size={18} color={item.color} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[common.productName, item.danger && { color: colors.danger }]}>{item.label}</Text>
                <Text style={common.muted}>{item.description}</Text>
              </View>
              <Icon name="chevronRight" size={12} color={colors.faint} />
            </Pressable>
          ))}
        </Card>
      )}

      <Button title="Keluar" variant="secondary" onPress={confirmSignOut} />
      <Text style={common.version}>Versi {Constants.expoConfig?.version}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  field: { width: '50%', gap: 2, paddingRight: 8 },
  listCard: { paddingVertical: 14, paddingHorizontal: 14, gap: 4 },
  sectionTitle: {
    fontSize: font.caption,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  rowDivider: { borderTopWidth: 1, borderColor: colors.divider },
  rowIcon: { width: 38, height: 38, borderRadius: radius.xl, alignItems: 'center', justifyContent: 'center' },
});
