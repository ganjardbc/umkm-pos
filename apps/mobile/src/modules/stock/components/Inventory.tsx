import { useCallback, useState, type ReactElement } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '../../../components/Avatar';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { Icon } from '../../../components/Icon';
import { Loading } from '../../../components/Loading';
import { SearchInput } from '../../../components/SearchInput';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { usePaginatedList } from '../../../helpers/usePaginatedList';
import { common } from '../../../styles/common';
import { colors, font, radius, tags } from '../../../styles/theme';
import { stockTag, type Product } from '../../cashier/helpers/cart';
import { useCategoryFilter } from '../../cashier/hooks/useCategoryFilter';
import { useStockAdjust } from '../hooks/useStockAdjust';
import { ADJUST } from '../services/rbac';

const PAGE_SIZE = 20;

type LowRow = { product_id: string; stock_qty: number; min_stock: number; products: { name: string; price: number } };

/** Stock per product at the active outlet. `header` is the page title and tabs. */
export function Inventory({ header, lowOnly, onShowAll }: { header: ReactElement; lowOnly: boolean; onShowAll: () => void }) {
  const { outlet, request } = useAuth();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const { category, chips, reload: reloadCategories } = useCategoryFilter();
  const canAdjust = !!outlet?.permissions.includes(ADJUST);

  const { rows: products, setRows: setProducts, error, fetching, load, loadMore } = usePaginatedList<Product>(async (page) => {
    if (lowOnly) {
      const { data } = await request<{ data: LowRow[] }>(
        `/stock/inventory?outlet_id=${outlet?.id}&low_stock_only=true&page=${page}&limit=${PAGE_SIZE}`,
      );
      return {
        rows: data.map((r) => ({ id: r.product_id, name: r.products.name, price: r.products.price, stock_qty: r.stock_qty, min_stock: r.min_stock })),
        more: data.length === PAGE_SIZE,
      };
    }
    const { data } = await request<{ data: Product[] }>(
      `/products?outlet_id=${outlet?.id}&page=${page}&limit=${PAGE_SIZE}${search ? `&search=${encodeURIComponent(search)}` : ''}${category ? `&category_id=${category}` : ''}`,
    );
    return { rows: data, more: data.length === PAGE_SIZE };
  });

  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => load(1), 300);
      return () => clearTimeout(timer);
    }, [outlet?.id, search, category, lowOnly]),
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
        contentContainerStyle={[common.page, { paddingBottom: canAdjust ? 16 : Math.max(insets.bottom, 16) }]}
        refreshing={false}
        onRefresh={() => load(1)}
        onEndReached={loadMore}
        // An element, not a component, so the search box keeps focus across renders.
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            {header}
            {lowOnly ? (
              <Button title="Tampilkan semua produk" variant="outline" onPress={onShowAll} />
            ) : (
              <>
                <SearchInput label="Cari produk" onChangeText={setSearch} placeholder="Cari produk..." value={search} />
                {chips}
              </>
            )}
            {!!notice && <ErrorText>{notice}</ErrorText>}
            {!!error && <ErrorRetry message={`Stok gagal dimuat. ${error}`} onRetry={() => { load(1); reloadCategories(); }} />}
            {fetching === 1 && !!products?.length && <Loading />}
          </View>
        }
        ListFooterComponent={fetching > 1 ? <Loading /> : undefined}
        ListEmptyComponent={
          error ? undefined : products && !fetching ? (
            <EmptyState
              icon="warehouse"
              title={lowOnly ? 'Tidak ada stok menipis' : search || category ? 'Produk tidak ditemukan' : 'Belum ada produk'}
              description={search || category ? 'Coba kata kunci atau kategori lain.' : undefined}
            />
          ) : (
            <Loading />
          )
        }
        renderItem={({ item }) => {
          const stock = stockTag(item.stock_qty, item.min_stock);
          const badgeColors = stock ? tags[stock.severity] : { bg: '#f0fdf4', fg: colors.success };
          return (
            // Without the permission it is a plain card, not a dead button.
            <Card onPress={canAdjust ? () => adjust(item) : undefined} style={styles.card}>
              <View style={styles.row}>
                <Avatar uri={item.thumbnail} name={item.name} size={46} />
                <View style={{ flex: 1, gap: 3 }}>
                  <Text numberOfLines={1} style={common.productName}>{item.name}</Text>
                  {/* The low stock endpoint does not send the category. */}
                  {!lowOnly && (
                    <Text numberOfLines={1} style={common.muted}>
                      {item.product_categories?.name ?? 'Tanpa kategori'}
                    </Text>
                  )}
                  {stock && (
                    <View style={styles.badges}>
                      <Tag {...stock} />
                    </View>
                  )}
                </View>
                <View style={styles.qtyCol}>
                  <View style={[styles.qtyBadge, { backgroundColor: badgeColors.bg }]}>
                    <Text accessibilityLabel={`Stok ${item.stock_qty}`} style={[styles.qtyText, { color: badgeColors.fg }]}>
                      {item.stock_qty}
                    </Text>
                  </View>
                  {!!item.min_stock && <Text style={styles.minText}>Min {item.min_stock}</Text>}
                </View>
                {canAdjust && <Icon name="chevronRight" size={12} color={colors.faint} />}
              </View>
            </Card>
          );
        }}
      />
      {sheet}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 13, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  qtyCol: { alignItems: 'flex-end', gap: 2 },
  qtyBadge: { minWidth: 44, paddingVertical: 4, paddingHorizontal: 10, borderRadius: radius.md, alignItems: 'center' },
  qtyText: { fontSize: font.lead, fontWeight: '700' },
  minText: { fontSize: 11, color: colors.faint },
});
