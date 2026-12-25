import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePaginatedList } from '../../../helpers/usePaginatedList';
import { Card } from '../../../components/Card';
import { ErrorText } from '../../../components/ErrorText';
import { SearchInput } from '../../../components/SearchInput';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { PageTitle } from '../../../components/PageTitle';
import { Tag } from '../../../components/Tag';
import { Loading } from '../../../components/Loading';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';
import { stockTag, type Product } from '../../cashier/helpers/cart';
import { useCategoryFilter } from '../../cashier/hooks/useCategoryFilter';
import { useStockAdjust } from '../hooks/useStockAdjust';
import { ADJUST } from '../services/rbac';

const PAGE_SIZE = 20;

export default function Stock() {
  const { outlet, request } = useAuth();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const { category, chips, reload: reloadCategories } = useCategoryFilter();
  const canAdjust = !!outlet?.permissions.includes(ADJUST);

  const { rows: products, setRows: setProducts, error, fetching, load, loadMore } = usePaginatedList<Product>(async (page) => {
    const { data } = await request<{ data: Product[] }>(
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

  return (
    <View style={common.fill}>
      <FlatList
        data={products ?? []}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[common.page, { paddingBottom: Math.max(insets.bottom, 16) }]}
        refreshing={false}
        onRefresh={() => load(1)}
        onEndReached={loadMore}
        // An element, not a component, so the search box keeps focus across renders.
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <PageTitle title="Stok" />
            <SearchInput
              label="Cari produk"
              onChangeText={setSearch}
              placeholder="Cari produk..."
              value={search}
            />
            {chips}
            {!!notice && <ErrorText>{notice}</ErrorText>}
            {!!error && <ErrorRetry message={`Stok gagal dimuat. ${error}`} onRetry={() => { load(1); reloadCategories(); }} />}
            {fetching === 1 && !!products?.length && <Loading />}
          </View>
        }
        ListFooterComponent={fetching > 1 ? <Loading /> : undefined}
        ListEmptyComponent={error ? undefined : products && !fetching ? <EmptyState icon="box" title={search || category ? 'Produk tidak ditemukan' : 'Belum ada produk'} description={search || category ? 'Coba kata kunci atau kategori lain.' : 'Tambahkan produk lewat web.'} /> : <Loading />}
        renderItem={({ item }) => {
          const stock = stockTag(item.stock_qty, item.min_stock);
          return (
            <Card
              // Without the permission it is a plain card, not a dead button.
              onPress={canAdjust ? () => adjust(item) : undefined}
              style={styles.item}
            >
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={common.productName}>{item.name}</Text>
                <Text style={common.muted}>{item.product_categories?.name ?? '-'}</Text>
                {stock && <Tag {...stock} />}
              </View>
              <Text accessibilityLabel={`Stok ${item.stock_qty}`} style={common.price}>{item.stock_qty}</Text>
            </Card>
          );
        }}
      />
      {sheet}
    </View>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
});
