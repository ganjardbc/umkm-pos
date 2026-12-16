import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { ImageEditBadge } from '../../../components/ImageEditBadge';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { InfoRow } from '../../../components/InfoRow';
import { Tag } from '../../../components/Tag';
import { Screen } from '../../../components/Screen';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { useAuth } from '../../../helpers/auth';
import { useImageEditor } from '../../../helpers/useImageEditor';
import { UPLOAD_CREATE } from '../../settings/services/rbac';
import { common } from '../../../styles/common';
import { getOutlets, getOwnMerchant, type Merchant, type Outlet } from '../services/api';
import { UPDATE } from '../services/rbac';
import { READ as OUTLET_READ } from '../../outlet/services/rbac';

const dateTime = (value: string) => new Date(value).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });

// Mirrors the web's /merchants.
export default function MerchantDetail() {
  const { outlet, request } = useAuth();
  const [merchant, setMerchant] = useState<Merchant | null>(null);
  const [error, setError] = useState('');
  const [outlets, setOutlets] = useState<Outlet[] | null>(null);
  const [outletsError, setOutletsError] = useState('');
  const canSeeOutlets = !!outlet?.permissions.includes(OUTLET_READ);

  const load = () => {
    setError('');
    getOwnMerchant(request)
      .then(setMerchant)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  };

  const loadOutlets = () => {
    if (!canSeeOutlets) return;
    setOutletsError('');
    getOutlets(request)
      .then(setOutlets)
      .catch((e) => setOutletsError(e instanceof Error ? e.message : String(e)));
  };

  const image = useImageEditor(`/merchants/${merchant?.id}/image`, load);
  const canEditLogo = !!outlet?.permissions.includes(UPDATE) && !!outlet.permissions.includes(UPLOAD_CREATE);

  // On focus, so the page is fresh when coming back from the edit screen.
  useFocusEffect(
    useCallback(() => {
      load();
      loadOutlets();
    }, []),
  );

  return (
    <Screen title="Merchant">
      {!!error && <ErrorRetry message={`Gagal memuat merchant. ${error}`} onRetry={load} />}
      {!merchant && !error && <Loading />}
      {merchant && (
        <Card>
          <View style={common.between}>
            <View style={{ flex: 1, gap: 8 }}>
              <Text accessibilityRole="header" style={common.title}>{merchant.name}</Text>
              {outlet?.permissions.includes(UPDATE) && (
                <Button small variant="secondary" title="Edit Merchant" onPress={() => router.push('/merchant/edit')} />
              )}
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
      {canSeeOutlets && (
        <>
          <Text accessibilityRole="header" style={common.bold}>Outlet{outlets ? ` (${outlets.length})` : ''}</Text>
          {!!outletsError && <ErrorRetry message={`Gagal memuat outlet. ${outletsError}`} onRetry={loadOutlets} />}
          {!outlets && !outletsError && <Loading />}
          {outlets?.length === 0 && <EmptyState icon="building" title="Belum ada outlet" />}
          {outlets?.map((item) => (
            <Card key={item.id}>
              <View style={common.between}>
                {item.logo ? (
                  <Image accessibilityLabel={`Logo ${item.name}`} source={{ uri: item.logo }} style={common.avatar} />
                ) : (
                  <View style={common.avatar}>
                    <Text style={common.avatarText}>{item.name.charAt(0).toUpperCase()}</Text>
                  </View>
                )}
                <Text numberOfLines={1} style={[common.productName, { flex: 1 }]}>{item.name}</Text>
                <Tag label={item.is_active ? 'Aktif' : 'Tidak Aktif'} severity={item.is_active ? 'success' : 'danger'} />
              </View>
              <View style={[common.divided, { gap: 8 }]}>
                <InfoRow label="Lokasi" value={item.location || '-'} valueStyle={[common.value, styles.value]} />
                <InfoRow label="Dibuat Pada" value={dateTime(item.created_at)} />
              </View>
            </Card>
          ))}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  logo: { width: 64, height: 64, borderRadius: 32 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  field: { width: '50%', gap: 2, paddingRight: 8 },
  // Long addresses wrap instead of squeezing the label.
  value: { flexShrink: 1, maxWidth: '65%', textAlign: 'right' },
});
