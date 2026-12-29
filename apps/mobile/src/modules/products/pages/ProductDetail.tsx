import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ErrorText } from '../../../components/ErrorText';
import { Avatar } from '../../../components/Avatar';
import { rupiah } from '../../../helpers/format';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { Icon } from '../../../components/Icon';
import { InfoRow } from '../../../components/InfoRow';
import { ImageEditBadge } from '../../../components/ImageEditBadge';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { useDelete } from '../../../helpers/useDelete';
import { useImageEditor } from '../../../helpers/useImageEditor';
import { UPLOAD_CREATE } from '../../settings/services/rbac';
import { PRODUCT_DELETE, PRODUCT_UPDATE } from '../services/rbac';
import { PageTitle } from '../../../components/PageTitle';
import { Screen } from '../../../components/Screen';
import { Tag } from '../../../components/Tag';
import { Loading } from '../../../components/Loading';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';
import { colors, radius, tags } from '../../../styles/theme';
import { stockTag, type Product } from '../../cashier/helpers/cart';
import { AdjustSheet } from '../../stock/components/AdjustSheet';
import { ADJUST } from '../../stock/services/rbac';
import { useFocusEffect } from '../../../helpers/useFocusEffect';

type Detail = Product & { is_active: boolean; cost?: string | number };

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function ProductDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { outlet, request } = useAuth();
  const [product, setProduct] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [adjusting, setAdjusting] = useState(false);
  // Option groups the user has opened or closed.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const permissions = outlet?.permissions ?? [];

  const loadProduct = () => {
    setError('');
    request<Detail>(`/products/${id}?outlet_id=${outlet?.id}`)
      .then(setProduct)
      .catch((e) => setError(message(e)));
  };

  // On focus, so a change made elsewhere shows when coming back.
  useFocusEffect(useCallback(loadProduct, [id, outlet?.id]));

  const image = useImageEditor(`/products/${id}/image`, loadProduct);
  const { remove, deleting, error: deleteError } = useDelete(router.back);
  const canUpdate = permissions.includes(PRODUCT_UPDATE);
  const canAdjustStock = !!product && permissions.includes(ADJUST);
  const stock = product && stockTag(product.stock_qty, product.min_stock);
  const minimum = product?.min_stock ?? 0;
  // The bar ends at twice the minimum, or at the stock itself when that is more.
  const scale = Math.max(product?.stock_qty ?? 0, minimum * 2, 1);
  const filled = (Math.max(product?.stock_qty ?? 0, 0) / scale) * 100;
  const openAdjust = () => {
    setNotice('');
    setAdjusting(true);
  };

  return (
    <View style={common.fill}>
      <Screen footer={canAdjustStock && <Button title="Sesuaikan Stok" onPress={openAdjust} />}>
        <PageTitle title="Detail Produk" />
        {!!notice && <ErrorText>{notice}</ErrorText>}
        {!!error && <ErrorRetry message={`Gagal memuat produk. ${error}`} onRetry={loadProduct} />}
        {!product && !error && <Loading />}
        {product && (
          <>
            <Card>
              <View style={styles.head}>
                <ImageEditBadge label="Ganti foto produk" busy={image.busy} onPress={canUpdate && permissions.includes(UPLOAD_CREATE) ? () => image.edit('Foto Produk', !!product.thumbnail) : undefined}>
                  <Avatar uri={product.thumbnail} name={product.name} label="Foto produk" size={72} />
                </ImageEditBadge>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text accessibilityRole="header" style={common.title}>{product.name}</Text>
                  <Text style={common.muted}>{product.product_categories?.name ?? '-'}</Text>
                  <View style={common.between}>
                    <Text style={common.price}>{rupiah(product.price)}</Text>
                    {/* Wrapped so the row can center it: Tag pins itself to the top. */}
                    <View>
                      <Tag label={product.is_active ? 'Aktif' : 'Tidak Aktif'} severity={product.is_active ? 'success' : 'danger'} />
                    </View>
                  </View>
                </View>
              </View>
              {canUpdate && <InfoRow label="Modal" value={rupiah(product.cost ?? 0)} />}
              {!!image.error && (image.retry ? <ErrorRetry message={image.error} onRetry={image.retry} /> : <ErrorText>{image.error}</ErrorText>)}
            </Card>
            <Card>
              <View style={common.between}>
                <Text accessibilityRole="header" style={common.bold}>Stok</Text>
                {stock ? <Tag {...stock} /> : <Tag label="Stok Aman" severity="success" />}
              </View>
              <View style={styles.amount}>
                <Text accessibilityLabel={`Stok saat ini ${product.stock_qty}`} style={[styles.number, stock && { color: tags[stock.severity].fg }]}>{product.stock_qty}</Text>
                <Text style={common.muted}>Minimum {minimum}</Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${filled}%`, backgroundColor: tags[stock?.severity ?? 'success'].fg }]} />
                {minimum > 0 && <View style={[styles.marker, { left: `${(minimum / scale) * 100}%` }]} />}
              </View>
              {!!stock && canAdjustStock && <Button title="+ Tambah stok" variant="outline" onPress={openAdjust} />}
            </Card>
            {!!product.product_option_groups?.length && <Text accessibilityRole="header" style={common.bold}>Opsi Produk</Text>}
            {!!product.product_option_groups?.length && (
              <Card>
                {product.product_option_groups.map((group, i) => {
                  // Only the first group starts open.
                  const open = toggled[group.id] ?? i === 0;
                  return (
                    <View key={group.id} style={[{ gap: 8 }, i > 0 && common.divided]}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ expanded: open }}
                        onPress={() => setToggled((all) => ({ ...all, [group.id]: !open }))}
                        style={styles.groupHead}
                      >
                        <View style={{ flex: 1, gap: 4 }}>
                          <Text style={common.productName}>{group.name}</Text>
                          <Text style={common.muted}>
                            {group.allow_multiple ? 'Boleh pilih banyak' : 'Pilih satu'} · {group.product_options.length} pilihan
                          </Text>
                        </View>
                        {/* Its own row: Tag pins itself to the top of the row it sits in. */}
                        <View style={styles.groupEnd}>
                          {group.is_required && <Tag label="Wajib" severity="info" />}
                          <Icon name={open ? 'chevronDown' : 'chevronRight'} size={14} color={colors.faint} />
                        </View>
                      </Pressable>
                      {open && group.product_options.map((option) => (
                        <InfoRow
                          key={option.id}
                          label={option.name}
                          labelStyle={common.message}
                          value={Number(option.price_delta) > 0 ? `+${rupiah(option.price_delta)}` : 'Gratis'}
                        />
                      ))}
                    </View>
                  );
                })}
              </Card>
            )}
            {canUpdate && <Button title="Ubah Produk" variant="outline" onPress={() => router.push(`/products/edit/${id}`)} />}
            {permissions.includes(PRODUCT_DELETE) && (
              <Button title="Hapus Produk" variant="danger" disabled={deleting} onPress={() => remove(`/products/${id}`, 'Hapus Produk?', `${product.name}. Stok dan riwayat stoknya ikut terhapus.`, 'Produk yang pernah terjual tidak bisa dihapus. Nonaktifkan lewat Ubah Produk.')} />
            )}
            {!!deleteError && <ErrorText>{deleteError}</ErrorText>}
          </>
        )}
      </Screen>
      <LoadingOverlay visible={deleting || image.saving} label={deleting ? 'Menghapus...' : 'Menyimpan...'} />
      {adjusting && product && (
        <AdjustSheet
          product={product}
          onClose={() => setAdjusting(false)}
          onSaved={() => {
            setAdjusting(false);
            loadProduct();
          }}
          onUnknown={() => {
            setAdjusting(false);
            setNotice('Jawaban server tidak diterima. Cek stok di bawah sebelum mengulang.');
            loadProduct();
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', gap: 12 },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  groupEnd: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  number: { fontSize: 32, fontWeight: '700', color: colors.text },
  amount: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  track: { height: 8, borderRadius: radius.full, backgroundColor: colors.divider },
  fill: { height: '100%', borderRadius: radius.full },
  marker: { position: 'absolute', top: -4, bottom: -4, width: 2, marginLeft: -1, backgroundColor: colors.muted },
});
