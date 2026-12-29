import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePaginatedList } from '../../../helpers/usePaginatedList';
import { Card } from '../../../components/Card';
import { ErrorText } from '../../../components/ErrorText';
import { Avatar } from '../../../components/Avatar';
import { SearchInput } from '../../../components/SearchInput';
import { rupiah } from '../../../helpers/format';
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
import { stockTag, type Product } from '../../cashier/helpers/cart';
import { useCategoryFilter } from '../../cashier/hooks/useCategoryFilter';
import { useStockAdjust } from '../../stock/hooks/useStockAdjust';
import { ADJUST } from '../../stock/services/rbac';
import { PRODUCT_CREATE, PRODUCT_UPDATE } from '../services/rbac';
import { useFocusEffect } from '../../../helpers/useFocusEffect';

type Item = Product & { is_active: boolean; cost?: string | number };

const PAGE_SIZE = 20;

// Mirrors the web's /product?tab=products.
export default function Products() {
  const { outlet, request } = useAuth();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const { category, chips, reload: reloadCategories } = useCategoryFilter();

  const { rows: products, setRows: setProducts, error, fetching, load, loadMore } = usePaginatedList<Item>(async (page) => {
    const { data } = await request<{ data: Item[] }>(
      `/products?outlet_id=${outlet?.id}&page=${page}&limit=${PAGE_SIZE}${search ? `&search=${encodeURIComponent(search)}` : ''}${category ? `&category_id=${category}` : ''}`,
    );
    return { rows: data, more: data.length === PAGE_SIZE };
  });

  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => load(1), 300);
      return () => clearTimeout(timer);
    }, [outlet?.id, search, category]),
  );

  const { adjust, notice, sheet } = useStockAdjust(
    (id, stock_qty) => setProducts((list) => list?.map((p) => (p.id === id ? { ...p, stock_qty } : p)) ?? null),
    () => load(1),
  );
  const canAdjust = !!outlet?.permissions.includes(ADJUST);
  const canCreate = !!outlet?.permissions.includes(PRODUCT_CREATE);

  return (
    <View style={common.fill}>
      <FlatList
        data={products ?? []}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[common.page, { paddingBottom: canCreate ? 16 : Math.max(insets.bottom, 16) }]}
        refreshing={false}
        onRefresh={() => load(1)}
        onEndReached={loadMore}
        // An element, not a component, so the search box keeps focus across renders.
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <PageTitle title="Produk" />
            <SearchInput
              label="Cari produk"
              onChangeText={setSearch}
              placeholder="Cari produk..."
              value={search}
            />
            {chips}
            {!!notice && <ErrorText>{notice}</ErrorText>}
            {!!error && <ErrorRetry message={`Produk gagal dimuat. ${error}`} onRetry={() => { load(1); reloadCategories(); }} />}
            {fetching === 1 && !!products?.length && <Loading />}
          </View>
        }
        ListFooterComponent={fetching > 1 ? <Loading /> : undefined}
        ListEmptyComponent={error ? undefined : products && !fetching ? <EmptyState icon="box" title={search || category ? 'Produk tidak ditemukan' : 'Belum ada produk'} description={search || category ? 'Coba kata kunci atau kategori lain.' : undefined} /> : <Loading />}
        renderItem={({ item }) => {
          const stock = stockTag(item.stock_qty, item.min_stock);
          return (
            <Card style={styles.item}>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push(`/products/${item.id}`)}
                style={{ gap: 12 }}
              >
                <View style={styles.head}>
                  <Avatar uri={item.thumbnail} name={item.name} />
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
                  <InfoRow label="Stok" value={String(item.stock_qty)} />
                  <InfoRow label="Stok Minimum" value={String(item.min_stock ?? 0)} />
                  {outlet?.permissions.includes(PRODUCT_UPDATE) && <InfoRow label="Modal" value={rupiah(item.cost ?? 0)} />}
                  {!!item.product_option_groups?.length && <InfoRow label="Opsi Produk" value={`${item.product_option_groups.length} grup`} />}
                </View>
              </Pressable>
              {canAdjust && <Button variant="outline" title="Sesuaikan Stok" onPress={() => adjust(item)} />}
            </Card>
          );
        }}
      />
      {canCreate && (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <View style={{ flex: 1 }}>
            <Button title="Impor Produk" variant="outline" onPress={() => router.push('/products/import')} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="+ Tambah Produk" onPress={() => router.push('/products/new')} />
          </View>
        </View>
      )}
      {sheet}
    </View>
  );
}

const styles = StyleSheet.create({
  item: { gap: 12, paddingVertical: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  footer: {
    flexDirection: 'row',
    gap: 10,
    padding: 16,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderColor: colors.divider,
  },
});
