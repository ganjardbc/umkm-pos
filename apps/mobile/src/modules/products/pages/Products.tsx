import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { FlatList, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AlertInfo } from '../../../components/AlertInfo';
import { Button } from '../../../components/Button';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { InfoRow } from '../../../components/InfoRow';
import { PageTitle } from '../../../components/PageTitle';
import { Tag } from '../../../components/Tag';
import { Loading } from '../../../components/Loading';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';
import { rupiah, stockTag, type Product } from '../../cashier/helpers/cart';
import { useStockAdjust } from '../../stock/hooks/useStockAdjust';
import { ADJUST } from '../../stock/services/rbac';

type Item = Product & { is_active: boolean; cost: string | number };

const PAGE_SIZE = 20;

// Mirrors the web's /product?tab=products.
export default function Products() {
  const { outlet, request } = useAuth();
  const insets = useSafeAreaInsets();
  const [products, setProducts] = useState<Item[] | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  // Page being fetched; 0 when idle.
  const [fetching, setFetching] = useState(0);
  const paging = useRef({ page: 1, more: false, request: 0 });

  const load = async (page: number) => {
    const id = ++paging.current.request;
    paging.current.more = false;
    setError('');
    setFetching(page);
    try {
      const { data } = await request<{ data: Item[] }>(
        `/products?outlet_id=${outlet?.id}&page=${page}&limit=${PAGE_SIZE}${search ? `&search=${encodeURIComponent(search)}` : ''}`,
      );
      // An older search answering late must not replace a newer one.
      if (id !== paging.current.request) return;
      paging.current = { page, more: data.length === PAGE_SIZE, request: id };
      setProducts((list) => (page === 1 ? data : [...(list ?? []), ...data]));
    } catch (e) {
      if (id !== paging.current.request) return;
      // Keep paging from where it was, so scrolling again retries.
      paging.current.more = page > 1;
      setError(e instanceof Error ? e.message : String(e));
    }
    if (id === paging.current.request) setFetching(0);
  };

  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => load(1), 300);
      return () => clearTimeout(timer);
    }, [outlet?.id, search]),
  );

  const { adjust, notice, sheet } = useStockAdjust(
    (id, stock_qty) => setProducts((list) => list?.map((p) => (p.id === id ? { ...p, stock_qty } : p)) ?? null),
    () => load(1),
  );
  const canAdjust = !!outlet?.permissions.includes(ADJUST);

  return (
    <View style={common.fill}>
      <FlatList
        data={products ?? []}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[common.page, { paddingBottom: Math.max(insets.bottom, 16) }]}
        refreshing={false}
        onRefresh={() => load(1)}
        onEndReached={() => paging.current.more && load(paging.current.page + 1)}
        // An element, not a component, so the search box keeps focus across renders.
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <PageTitle title="Produk" />
            <AlertInfo severity="info" icon="info" description="Tambah, ubah, dan hapus produk hanya tersedia di web." />
            <TextInput
              accessibilityLabel="Cari produk"
              onChangeText={setSearch}
              placeholder="Cari produk..."
              style={[common.input, { backgroundColor: colors.white }]}
              value={search}
            />
            {!!notice && <Text accessibilityLiveRegion="polite" style={common.error}>{notice}</Text>}
            {!!error && <ErrorRetry message={`Produk gagal dimuat. ${error}`} onRetry={() => load(1)} />}
            {fetching === 1 && !!products?.length && <Loading />}
          </View>
        }
        ListFooterComponent={fetching > 1 ? <Loading /> : undefined}
        ListEmptyComponent={error ? undefined : products && !fetching ? <EmptyState icon="box" title={search ? 'Produk tidak ditemukan' : 'Belum ada produk'} description={search ? 'Coba kata kunci lain.' : 'Tambahkan produk lewat web.'} /> : <Loading />}
        renderItem={({ item }) => {
          const stock = stockTag(item.stock_qty, item.min_stock);
          const options = item.product_option_groups?.length ?? 0;
          return (
            <View style={[common.card, styles.item]}>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push(`/products/${item.id}`)}
                style={{ gap: 12 }}
              >
                <View style={styles.head}>
                  {item.thumbnail ? (
                    <Image source={{ uri: item.thumbnail }} style={common.avatar} />
                  ) : (
                    <View style={common.avatar}>
                      <Text style={common.avatarText}>{item.name.charAt(0).toUpperCase()}</Text>
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={common.productName}>{item.name}</Text>
                    <Text style={common.muted}>{item.product_categories?.name ?? '-'}</Text>
                    <Text style={common.price}>{rupiah(item.price)}</Text>
                  </View>
                  <View style={common.chips}>
                    <Tag label={item.is_active ? 'Aktif' : 'Tidak Aktif'} severity={item.is_active ? 'success' : 'danger'} />
                    {stock && <Tag {...stock} />}
                  </View>
                </View>
                <View style={[common.divided, { gap: 6 }]}>
                  <InfoRow label="Modal" value={rupiah(item.cost)} />
                  <InfoRow label="Stok" value={String(item.stock_qty)} />
                  <InfoRow label="Stok Minimum" value={String(item.min_stock ?? 0)} />
                  {options > 0 && <InfoRow label="Opsi Produk" value={`${options} grup`} />}
                </View>
              </Pressable>
              {canAdjust && <Button variant="outline" title="Sesuaikan Stok" onPress={() => adjust(item)} />}
            </View>
          );
        }}
      />
      {sheet}
    </View>
  );
}

const styles = StyleSheet.create({
  item: { gap: 12, paddingVertical: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
