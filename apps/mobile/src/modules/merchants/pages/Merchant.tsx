import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { ImageEditBadge } from '../../../components/ImageEditBadge';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { Screen } from '../../../components/Screen';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { useAuth } from '../../../helpers/auth';
import { useImageEditor } from '../../../helpers/useImageEditor';
import { UPLOAD_CREATE } from '../../settings/services/rbac';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { common } from '../../../styles/common';
import { getOwnMerchant, type Merchant } from '../services/api';
import { UPDATE } from '../services/rbac';

const dateTime = (value: string) => new Date(value).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });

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

  return (
    <Screen
      title="Merchant"
      footer={merchant && outlet?.permissions.includes(UPDATE) ? <Button title="Edit Merchant" onPress={() => router.push('/merchant/edit')} /> : undefined}
    >
      {!!error && <ErrorRetry message={`Gagal memuat merchant. ${error}`} onRetry={load} />}
      {!merchant && !error && <Loading />}
      {merchant && (
        <Card>
          <View style={common.between}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text accessibilityRole="header" style={common.title}>{merchant.name}</Text>
              <Text style={common.muted}>{merchant.slug}</Text>
            </View>
            <ImageEditBadge label="Ganti logo" busy={image.busy} onPress={canEditLogo ? () => image.edit('Logo Merchant', !!merchant.logo) : undefined}>
              {merchant.logo ? (
                <Image accessibilityLabel="Logo merchant" source={{ uri: merchant.logo }} style={[common.avatar, styles.logo]} />
              ) : (
                <View style={[common.avatar, styles.logo]}>
                  <Text style={common.avatarText}>{merchant.name.charAt(0).toUpperCase()}</Text>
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
              ['Nama Merchant', merchant.name],
              ['Slug', merchant.slug],
              ['Nomor Telepon', merchant.phone || '-'],
              ['Alamat', merchant.address || '-'],
              ['Dibuat Pada', dateTime(merchant.created_at)],
              ['Diperbarui Pada', dateTime(merchant.updated_at)],
            ].map(([label, value]) => (
              <View key={label} style={styles.field}>
                <Text style={common.muted}>{label}</Text>
                <Text style={common.message}>{value}</Text>
              </View>
            ))}
          </View>
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  logo: { width: 64, height: 64, borderRadius: 32 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  field: { width: '50%', gap: 2, paddingRight: 8 },
});
