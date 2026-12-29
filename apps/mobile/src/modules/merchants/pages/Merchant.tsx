import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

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
import { dateTime } from '../../../helpers/format';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { useImageEditor } from '../../../helpers/useImageEditor';
import { common } from '../../../styles/common';
import { colors, font, stats } from '../../../styles/theme';
import { UPLOAD_CREATE } from '../../settings/services/rbac';
import { getOwnMerchant, type Merchant } from '../services/api';
import { UPDATE } from '../services/rbac';

// Mirrors the web's /merchants.
export default function MerchantDetail() {
  const { outlet, request } = useAuth();
  const [merchant, setMerchant] = useState<Merchant | null>(null);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    getOwnMerchant(request)
      .then(setMerchant)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  };

  const image = useImageEditor(`/merchants/${merchant?.id}/image`, load);
  const canEditLogo = !!outlet?.permissions.includes(UPDATE) && !!outlet.permissions.includes(UPLOAD_CREATE);

  // On focus, so the page is fresh when coming back from the edit screen.
  useFocusEffect(useCallback(load, []));

  const details: { icon: IconName; color: string; bg: string; label: string; value: string }[] = merchant
    ? [
        { icon: 'shop', color: stats.purple, bg: '#f5f3ff', label: 'Nama Merchant', value: merchant.name },
        { icon: 'globe', color: stats.blue, bg: '#eff6ff', label: 'Slug', value: merchant.slug },
        { icon: 'phone', color: stats.green, bg: '#f0fdf4', label: 'Nomor Telepon', value: merchant.phone || 'Belum diatur' },
        { icon: 'mapMarker', color: colors.primary600, bg: colors.primary50, label: 'Alamat', value: merchant.address || 'Belum diatur' },
      ]
    : [];

  return (
    <View style={common.fill}>
      <Screen
        title="Merchant"
        footer={
          merchant && outlet?.permissions.includes(UPDATE) ? (
            <Button title="Edit Merchant" onPress={() => router.push('/merchant/edit')} />
          ) : undefined
        }
      >
        {!!error && <ErrorRetry message={`Gagal memuat merchant. ${error}`} onRetry={load} />}
        {!merchant && !error && <Loading />}
        {merchant && (
          <>
            {/* Merchant Identity (no card wrapper, logo on right) */}
            <View style={styles.heroSection}>
              <View style={styles.heroTop}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text accessibilityRole="header" style={common.title} numberOfLines={2}>{merchant.name}</Text>
                  <Text style={common.muted} numberOfLines={1}>{merchant.slug}</Text>
                </View>
                <ImageEditBadge
                  label="Ganti logo"
                  busy={image.busy}
                  onPress={canEditLogo ? () => image.edit('Logo Merchant', !!merchant.logo) : undefined}
                >
                  <Avatar uri={merchant.logo} name={merchant.name} label="Logo merchant" size={68} />
                </ImageEditBadge>
              </View>
              {!!image.error &&
                (image.retry ? <ErrorRetry message={image.error} onRetry={image.retry} /> : <ErrorText>{image.error}</ErrorText>)}
            </View>

            {/* Business Information */}
            <Card style={styles.sectionCard}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>Informasi Usaha</Text>
              {details.map((item, i) => (
                <View key={item.label} style={[styles.infoRow, i > 0 && styles.rowDivider]}>
                  <View style={[styles.rowIcon, { backgroundColor: item.bg }]}>
                    <Icon name={item.icon} size={16} color={item.color} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={common.muted}>{item.label}</Text>
                    <Text style={common.message}>{item.value}</Text>
                  </View>
                </View>
              ))}
            </Card>

            {/* Timestamps */}
            <Card style={styles.sectionCard}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>Riwayat</Text>
              <View style={styles.metaGrid}>
                <View style={styles.metaItem}>
                  <Text style={common.muted}>Dibuat Pada</Text>
                  <Text style={common.value}>{dateTime(merchant.created_at)}</Text>
                </View>
                <View style={styles.metaItem}>
                  <Text style={common.muted}>Diperbarui Pada</Text>
                  <Text style={common.value}>{dateTime(merchant.updated_at)}</Text>
                </View>
              </View>
            </Card>
          </>
        )}
      </Screen>
      <LoadingOverlay visible={image.saving} label="Menyimpan..." />
    </View>
  );
}

const styles = StyleSheet.create({
  heroSection: { paddingHorizontal: 2, paddingVertical: 4, gap: 10 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },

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

  metaGrid: { flexDirection: 'row', gap: 12, paddingTop: 4 },
  metaItem: { flex: 1, gap: 2 },
});
