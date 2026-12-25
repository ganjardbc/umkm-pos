import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePaginatedList } from '../../../helpers/usePaginatedList';
import { ErrorText } from '../../../components/ErrorText';
import { Avatar } from '../../../components/Avatar';
import { SearchInput } from '../../../components/SearchInput';
import { dateTime, rupiah } from '../../../helpers/format';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { Icon } from '../../../components/Icon';
import { InfoRow } from '../../../components/InfoRow';
import { PageTitle } from '../../../components/PageTitle';
import { Tag } from '../../../components/Tag';
import { Loading } from '../../../components/Loading';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';
import { colors, radius, tags } from '../../../styles/theme';
import { stockTag, type Product } from '../../cashier/helpers/cart';
import { AdjustSheet } from '../../stock/components/AdjustSheet';
import { REASONS } from '../../stock/helpers/adjust';
import { ADJUST, READ as STOCK_READ } from '../../stock/services/rbac';

type Detail = Product & {
  slug: string;
  cost: string | number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  merchants?: { name?: string };
};
type Log = { id: string; change_qty: number; stock_after?: number | null; reason?: string | null; note?: string | null; created_at: string };

const PAGE_SIZE = 10;
const LABELS = new Map([...REASONS.increase, ...REASONS.decrease].map((r) => [r.value, r.label]));
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

// Mirrors the web's product detail page: information, stock adjustment and stock history.
export default function ProductDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { outlet, request } = useAuth();
  const insets = useSafeAreaInsets();
  const [product, setProduct] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [adjusting, setAdjusting] = useState(false);
  // Option groups the user has opened or closed.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const permissions = outlet?.permissions ?? [];
  const canSeeLogs = permissions.includes(STOCK_READ);

  const loadProduct = () => {
    setError('');
    request<Detail>(`/products/${id}?outlet_id=${outlet?.id}`)
      .then(setProduct)
      .catch((e) => setError(message(e)));
  };

  const { rows: logs, error: logsError, fetching, load, loadMore } = usePaginatedList<Log>(async (page) => {
    const { data } = await request<{ data: Log[] }>(`/stock/logs?product_id=${id}&outlet_id=${outlet?.id}&page=${page}&limit=${PAGE_SIZE}${search ? `&search=${encodeURIComponent(search)}` : ''}`);
    return { rows: data, more: data.length === PAGE_SIZE };
  });
  const loadLogs = () => {
    if (canSeeLogs) load(1);
  };

  const reload = () => {
    loadProduct();
    loadLogs();
  };

  // On focus, so the page is fresh when coming back from the edit screen.
  useFocusEffect(useCallback(loadProduct, [id, outlet?.id]));
  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(loadLogs, 300);
      return () => clearTimeout(timer);
    }, [id, outlet?.id, search]),
  );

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
      <FlatList
        data={logs ?? []}
        keyExtractor={(log) => log.id}
        contentContainerStyle={[common.page, { paddingBottom: canAdjustStock ? 16 : Math.max(insets.bottom, 16) }]}
        refreshing={false}
        keyboardShouldPersistTaps="handled"
        onRefresh={reload}
        onEndReached={loadMore}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <PageTitle title="Detail Produk" />
            {!!notice && <ErrorText>{notice}</ErrorText>}
            {!!error && <ErrorRetry message={`Gagal memuat produk. ${error}`} onRetry={loadProduct} />}
            {!product && !error && <Loading />}
            {product && (
              <>
                <Card>
                  <View style={styles.head}>
                    <Avatar uri={product.thumbnail} name={product.name} label="Foto produk" size={72} />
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
                <Text accessibilityRole="header" style={common.bold}>Informasi Produk</Text>
                <Card>
                  <InfoRow label="Modal" value={rupiah(product.cost)} />
                  <InfoRow label="Slug" value={product.slug} />
                  <InfoRow label="Merchant" value={product.merchants?.name ?? '-'} />
                  <InfoRow label="Dibuat Pada" value={dateTime(product.created_at)} />
                  <InfoRow label="Diperbarui Pada" value={dateTime(product.updated_at)} />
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
              </>
            )}
            {canSeeLogs && <Text accessibilityRole="header" style={common.bold}>Riwayat Stok</Text>}
            {canSeeLogs && (
              <SearchInput
                label="Cari riwayat stok"
                onChangeText={setSearch}
                placeholder="Cari..."
                value={search}
              />
            )}
            {!!logsError && <ErrorRetry message={`Gagal memuat riwayat stok. ${logsError}`} onRetry={loadLogs} />}
            {fetching === 1 && !!logs?.length && <Loading />}
          </View>
        }
        ListFooterComponent={fetching > 1 ? <Loading /> : undefined}
        ListEmptyComponent={!canSeeLogs || logsError ? undefined : logs && !fetching ? <EmptyState icon="list" title="Belum ada riwayat stok" /> : <Loading />}
        renderItem={({ item }) => (
          <View style={[common.card, styles.log]}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={common.productName}>{(item.reason && LABELS.get(item.reason)) || item.reason || '-'}</Text>
              {!!item.note && <Text style={common.muted}>{item.note}</Text>}
              <Text style={common.muted}>{dateTime(item.created_at)}</Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}>
              <Text style={[common.price, { color: item.change_qty > 0 ? colors.primary : colors.danger }]}>
                {item.change_qty > 0 ? '+' : ''}{item.change_qty}
              </Text>
              <Text style={common.muted}>Sisa {item.stock_after ?? '-'}</Text>
            </View>
          </View>
        )}
      />
      {canAdjustStock && (
        <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Button
            title="Sesuaikan Stok"
            onPress={openAdjust}
          />
        </View>
      )}
      {adjusting && product && (
        <AdjustSheet
          product={product}
          onClose={() => setAdjusting(false)}
          onSaved={() => {
            setAdjusting(false);
            reload();
          }}
          onUnknown={() => {
            setAdjusting(false);
            setNotice('Jawaban server tidak diterima. Cek stok dan riwayat di bawah sebelum mengulang.');
            reload();
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { padding: 16, backgroundColor: colors.white, borderTopWidth: 1, borderColor: colors.divider },
  head: { flexDirection: 'row', gap: 12 },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44 },
  groupEnd: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  number: { fontSize: 32, fontWeight: '700', color: colors.text },
  amount: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  track: { height: 8, borderRadius: radius.full, backgroundColor: colors.divider },
  fill: { height: '100%', borderRadius: radius.full },
  marker: { position: 'absolute', top: -4, bottom: -4, width: 2, marginLeft: -1, backgroundColor: colors.muted },
  log: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
});
