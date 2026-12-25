import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Text, View } from 'react-native';

import { usePaginatedList } from '../../../helpers/usePaginatedList';
import { ErrorText } from '../../../components/ErrorText';
import { SearchInput } from '../../../components/SearchInput';
import { Loading } from '../../../components/Loading';
import { useAuth } from '../../../helpers/auth';
import * as cart from '../helpers/cart';
import { useCart } from '../stores/cart-context';
import { OptionDialog } from './OptionDialog';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { FilterChips } from '../../../components/FilterChips';
import { PageTitle } from '../../../components/PageTitle';
import { CartBar } from './CartBar';
import { ProductCard } from './ProductCard';
import { common } from '../../../styles/common';
import { CATEGORY_READ } from '../services/rbac';

type Category = { id: string; name: string };
const PAGE_SIZE = 20;

export function ProductList() {
  const { outlet, request } = useAuth();
  const { lines, discount, pending, addTo, add } = useCart();
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [configuring, setConfiguring] = useState<cart.Product | null>(null);

  const { rows: products, error, fetching, load, loadMore } = usePaginatedList<cart.Product>(async (page) => {
    const query = [
      `outlet_id=${outlet?.id}`,
      `page=${page}`,
      `limit=${PAGE_SIZE}`,
      search && `search=${encodeURIComponent(search)}`,
      category && `category_id=${category}`,
    ]
      .filter(Boolean)
      .join('&');
    const { data } = await request<{ data: cart.Product[] }>(`/products?${query}`);
    return { rows: data, more: data.length === PAGE_SIZE };
  });

  // Also reloads on return, so stock is current after a sale.
  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => load(1), 300);
      return () => clearTimeout(timer);
    }, [outlet?.id, search, category]),
  );

  // Only filter chips: a failure is retried together with the products.
  const loadCategories = () => {
    if (!outlet?.permissions.includes(CATEGORY_READ)) return;
    request<Category[]>('/products/categories/active/list')
      .then(setCategories)
      .catch(() => {});
  };

  useEffect(loadCategories, [outlet?.id]);

  const count = lines.reduce((sum, l) => sum + l.qty, 0);
  const { total } = cart.totals(lines, discount);

  const press = (product: cart.Product) => {
    if (product.product_option_groups?.length) setConfiguring(product);
    else add(product);
  };

  return (
    <View style={common.fill}>
      <FlatList
        data={(products ?? []).filter((p) => p.is_active !== false)}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        numColumns={2}
        columnWrapperStyle={{ gap: 12 }}
        contentContainerStyle={common.page}
        // An element, not a component, so the search box keeps focus across renders.
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <PageTitle title="Kasir" />
            <SearchInput
              label="Cari produk"
              onChangeText={setSearch}
              placeholder="Cari produk..."
              value={search}
            />
            {categories.length > 0 && (
              <FilterChips
                items={[{ id: '', name: 'Semua Kategori' }, ...categories].map((c) => ({ value: c.id, label: c.name }))}
                selected={category}
                onSelect={setCategory}
              />
            )}
            {!!error && <ErrorRetry message={`Produk gagal dimuat. ${error}`} onRetry={() => { load(1); loadCategories(); }} />}
            {fetching === 1 && !!products?.length && <Loading />}
            {!!addTo && <Text style={common.message}>Menambah item ke pesanan {addTo.label}. Buka keranjang untuk mengirim atau membatalkan.</Text>}
            {!!pending && <ErrorText>Ada pembayaran yang belum pasti. Buka keranjang.</ErrorText>}
          </View>
        }
        ListFooterComponent={fetching > 1 ? <Loading /> : undefined}
        ListEmptyComponent={error ? undefined : products && !fetching ? <EmptyState icon="box" title={search || category ? 'Produk tidak ditemukan' : 'Belum ada produk'} description={search || category ? 'Coba kata kunci atau kategori lain.' : 'Tambahkan produk lewat web.'} /> : <Loading />}
        onEndReached={loadMore}
        renderItem={({ item }) => (
          <ProductCard item={item} inCart={cart.qtyInCart(lines, item.id)} locked={!!pending} onPress={() => press(item)} />
        )}
      />
      <CartBar count={count} total={total} disabled={!count && !pending && !addTo} />
      {configuring && (
        <OptionDialog
          product={configuring}
          onClose={() => setConfiguring(null)}
          onConfirm={(options) => {
            add(configuring, options);
            setConfiguring(null);
          }}
        />
      )}
    </View>
  );
}
