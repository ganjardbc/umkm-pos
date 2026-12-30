import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '../../../components/Avatar';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { showConfirm } from '../../../components/ConfirmDialog';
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

  const accountInfo: { icon: IconName; color: string; bg: string; label: string; value: string }[] = profile
    ? [
        { icon: 'user', color: stats.purple, bg: '#f5f3ff', label: 'Nama Pengguna', value: `@${profile.username}` },
        { icon: 'globe', color: stats.blue, bg: '#eff6ff', label: 'Email', value: profile.email },
      ]
    : [];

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
    showConfirm({
      title: 'Keluar dari Akun?',
      message: 'Anda perlu masuk kembali untuk melanjutkan transaksi.',
      confirmText: 'Keluar',
      tone: 'danger',
      icon: 'powerOff',
      onConfirm: signOut,
    });

  return (
    <View style={common.fill}>
      <Screen title="Akun" inTab>
        {!!error && <ErrorRetry message={`Gagal memuat profil. ${error}`} onRetry={load} />}
        {!profile && !error && <Loading />}
        {profile && (
          <>
            {/* User Identity (no card wrapper, round avatar on right) */}
            <View style={styles.heroSection}>
              <View style={styles.heroTop}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text accessibilityRole="header" style={common.title} numberOfLines={2}>{profile.name}</Text>
                  <Text style={common.muted} numberOfLines={1}>@{profile.username}</Text>
                  {outlet.permissions.includes(PROFILE_UPDATE) && (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => router.push('/profile/edit')}
                      style={({ pressed }) => [styles.editPill, pressed && { opacity: 0.75 }]}
                    >
                      <Text style={styles.editPillText}>Ubah Profil</Text>
                      <Icon name="chevronRight" size={10} color={colors.primary600} />
                    </Pressable>
                  )}
                </View>
                <ImageEditBadge
                  label="Ganti foto profil"
                  busy={image.busy}
                  onPress={canEditPhoto ? () => image.edit('Foto Profil', !!profile.avatar) : undefined}
                >
                  <Avatar uri={profile.avatar} name={profile.name} label="Foto profil" size={68} round />
                </ImageEditBadge>
              </View>
              {!!image.error &&
                (image.retry ? <ErrorRetry message={image.error} onRetry={image.retry} /> : <ErrorText>{image.error}</ErrorText>)}
            </View>

            {/* Account Info Card */}
            <Card style={styles.listCard}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>Informasi Akun</Text>
              {accountInfo.map((item, i) => (
                <View key={item.label} style={[styles.row, i > 0 && styles.rowDivider]}>
                  <View style={[styles.infoIcon, { backgroundColor: item.bg }]}>
                    <Icon name={item.icon} size={16} color={item.color} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={common.muted}>{item.label}</Text>
                    <Text style={common.message} numberOfLines={1}>{item.value}</Text>
                  </View>
                </View>
              ))}
            </Card>
          </>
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
      <LoadingOverlay visible={image.saving} label="Menyimpan..." />
    </View>
  );
}

const styles = StyleSheet.create({
  heroSection: { paddingHorizontal: 2, paddingVertical: 4, gap: 10 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  editPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
    paddingVertical: 5,
    paddingHorizontal: 11,
    borderRadius: radius.full,
    backgroundColor: colors.primary50,
  },
  editPillText: { fontSize: font.caption, fontWeight: '700', color: colors.primary600 },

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
  infoIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  rowIcon: { width: 38, height: 38, borderRadius: radius.xl, alignItems: 'center', justifyContent: 'center' },
});
