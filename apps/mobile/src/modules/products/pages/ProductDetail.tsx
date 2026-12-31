import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '../../../components/Avatar';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { Icon } from '../../../components/Icon';
import { ImageEditBadge } from '../../../components/ImageEditBadge';
import { InfoRow } from '../../../components/InfoRow';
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
import { colors, font, radius, stats, tags } from '../../../styles/theme';
import { stockTag, type Product } from '../../cashier/helpers/cart';
import { PriceHistoryCard } from '../../purchase/components/PriceHistoryCard';
import { READ as PURCHASE_READ } from '../../purchase/services/rbac';
import { UPLOAD_CREATE } from '../../settings/services/rbac';
import { AdjustSheet } from '../../stock/components/AdjustSheet';
import { ADJUST } from '../../stock/services/rbac';
import { PRODUCT_DELETE, PRODUCT_UPDATE } from '../services/rbac';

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
  const canDelete = permissions.includes(PRODUCT_DELETE);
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

  const price = Number(product?.price ?? 0);
  const cost = Number(product?.cost ?? 0);
  const profit = price - cost;
  const marginPct = price > 0 ? Math.round((profit / price) * 100) : 0;

  const footer = product && (canAdjustStock || canUpdate) ? (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {canAdjustStock && (
        <View style={{ flex: 1 }}>
          <Button
            title="Sesuaikan Stok"
            variant={canUpdate ? 'outline' : undefined}
            onPress={openAdjust}
          />
        </View>
      )}
      {canUpdate && (
        <View style={{ flex: 1 }}>
          <Button title="Ubah Produk" onPress={() => router.push(`/products/edit/${id}`)} />
        </View>
      )}
    </View>
  ) : undefined;

  return (
    <View style={common.fill}>
      <Screen footer={footer}>
        <PageTitle title="Detail Produk" />
        {!!notice && <ErrorText>{notice}</ErrorText>}
        {!!error && <ErrorRetry message={`Gagal memuat produk. ${error}`} onRetry={loadProduct} />}
        {!product && !error && <Loading />}
        {product && (
          <>
            {/* Product Identity (no card wrapper, square image on right) */}
            <View style={styles.heroSection}>
              <View style={styles.heroTop}>
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={styles.badges}>
                    <Tag label={product.is_active ? 'Aktif' : 'Tidak Aktif'} severity={product.is_active ? 'success' : 'danger'} />
                    {stock && <Tag {...stock} />}
                  </View>
                  <Text accessibilityRole="header" style={common.title} numberOfLines={2}>{product.name}</Text>
                  <Text style={common.muted} numberOfLines={1}>
                    {product.product_categories?.name ?? 'Tanpa kategori'}
                  </Text>
                </View>
                <ImageEditBadge
                  label="Ganti foto produk"
                  busy={image.busy}
                  onPress={canUpdate && permissions.includes(UPLOAD_CREATE) ? () => image.edit('Foto Produk', !!product.thumbnail) : undefined}
                >
                  <Avatar uri={product.thumbnail} name={product.name} label="Foto produk" size={72} />
                </ImageEditBadge>
              </View>
              {!!image.error &&
                (image.retry ? <ErrorRetry message={image.error} onRetry={image.retry} /> : <ErrorText>{image.error}</ErrorText>)}
            </View>

            {/* Price & Cost Highlights */}
            <View style={styles.highlightRow}>
              <View style={[styles.highlightCard, styles.highlightAccent]}>
                <View style={[styles.miniIcon, { backgroundColor: colors.primary50 }]}>
                  <Icon name="wallet" size={16} color={colors.primary600} />
                </View>
                <Text style={common.muted}>Harga Jual</Text>
                <Text style={styles.priceValue} numberOfLines={1} adjustsFontSizeToFit>
                  {rupiah(price)}
                </Text>
              </View>

              {canUpdate && (
                <View style={styles.highlightCard}>
                  <View style={common.between}>
                    <View style={[styles.miniIcon, { backgroundColor: '#f5f3ff' }]}>
                      <Icon name="tags" size={15} color={stats.purple} />
                    </View>
                    {cost > 0 && (
                      <Text style={[styles.marginText, { color: profit >= 0 ? colors.success : colors.danger }]}>
                        {profit >= 0 ? `+${marginPct}%` : `${marginPct}%`}
                      </Text>
                    )}
                  </View>
                  <Text style={common.muted}>Modal</Text>
                  <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
                    {rupiah(cost)}
                  </Text>
                </View>
              )}
            </View>

            {/* Stock Card */}
            <Card style={styles.sectionCard}>
              <View style={common.between}>
                <Text accessibilityRole="header" style={styles.sectionTitle}>Stok Outlet</Text>
                {stock ? <Tag {...stock} /> : <Tag label="Stok Aman" severity="success" />}
              </View>
              <View style={styles.amount}>
                <Text
                  accessibilityLabel={`Stok saat ini ${product.stock_qty}`}
                  style={[styles.number, stock && { color: tags[stock.severity].fg }]}
                >
                  {product.stock_qty}
                </Text>
                <Text style={common.muted}>Minimum {minimum}</Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${filled}%`, backgroundColor: tags[stock?.severity ?? 'success'].fg }]} />
                {minimum > 0 && <View style={[styles.marker, { left: `${(minimum / scale) * 100}%` }]} />}
              </View>
            </Card>

            {permissions.includes(PURCHASE_READ) && <PriceHistoryCard productId={id} />}

            {/* Option Groups */}
            {!!product.product_option_groups?.length && (
              <Card style={styles.sectionCard}>
                <Text accessibilityRole="header" style={styles.sectionTitle}>
                  Opsi Produk ({product.product_option_groups.length})
                </Text>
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
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={common.productName}>{group.name}</Text>
                          <Text style={common.muted}>
                            {group.allow_multiple ? 'Pilih banyak' : 'Pilih satu'} · {group.product_options.length} pilihan
                          </Text>
                        </View>
                        <View style={styles.groupEnd}>
                          {group.is_required && <Tag label="Wajib" severity="info" />}
                          <Icon name={open ? 'chevronDown' : 'chevronRight'} size={13} color={colors.faint} />
                        </View>
                      </Pressable>
                      {open &&
                        group.product_options.map((option) => (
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

            {/* Destructive Delete kept safely in scroll body */}
            {canDelete && (
              <View style={{ marginTop: 8 }}>
                <Button
                  title="Hapus Produk"
                  variant="danger"
                  disabled={deleting}
                  onPress={() =>
                    remove(
                      `/products/${id}`,
                      'Hapus Produk?',
                      `${product.name}. Stok dan riwayat stoknya ikut terhapus.`,
                      'Produk yang pernah terjual tidak bisa dihapus. Nonaktifkan lewat Ubah Produk.',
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
  heroSection: { paddingHorizontal: 2, paddingVertical: 4, gap: 10 },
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
  priceValue: { fontSize: font.lead, fontWeight: '800', color: colors.primary },
  statValue: { fontSize: font.lead, fontWeight: '700', color: colors.text },
  marginText: { fontSize: font.caption, fontWeight: '700' },

  sectionCard: { paddingVertical: 14, paddingHorizontal: 14, gap: 10 },
  sectionTitle: {
    fontSize: font.caption,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 40 },
  groupEnd: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  number: { fontSize: 30, fontWeight: '800', color: colors.text },
  amount: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  track: { height: 8, borderRadius: radius.full, backgroundColor: colors.divider },
  fill: { height: '100%', borderRadius: radius.full },
  marker: { position: 'absolute', top: -4, bottom: -4, width: 2, marginLeft: -1, backgroundColor: colors.muted },
});
