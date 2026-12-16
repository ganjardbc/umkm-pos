import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Text, TextInput, View } from 'react-native';

import { Loading } from '../../../components/Loading';
import { useAuth } from '../../../helpers/auth';
import * as cart from '../helpers/cart';
import { useCart } from '../stores/cart-context';
import { OptionDialog } from './OptionDialog';
import { colors } from '../../../styles/theme';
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
  const [products, setProducts] = useState<cart.Product[] | null>(null);
  // Page being fetched; 0 when idle.
  const [fetching, setFetching] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [error, setError] = useState('');
  const [configuring, setConfiguring] = useState<cart.Product | null>(null);
  const paging = useRef({ page: 1, more: true, request: 0 });

  const load = async (page: number) => {
    const id = ++paging.current.request;
    // No further pages until the first one of a new filter has landed.
    if (page === 1) paging.current.more = false;
    setError('');
    setFetching(page);
    const query = [
      `outlet_id=${outlet?.id}`,
      `page=${page}`,
      `limit=${PAGE_SIZE}`,
      search && `search=${encodeURIComponent(search)}`,
      category && `category_id=${category}`,
    ]
      .filter(Boolean)
      .join('&');
    try {
      const { data } = await request<{ data: cart.Product[] }>(`/products?${query}`);
      // An older search answering late must not replace a newer one.
      if (id !== paging.current.request) return;
      paging.current = { page, more: data.length === PAGE_SIZE, request: id };
      setProducts((list) => (page === 1 ? data : [...(list ?? []), ...data]));
    } catch (e) {
      if (id === paging.current.request) setError(e instanceof Error ? e.message : String(e));
    }
    if (id === paging.current.request) setFetching(0);
  };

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
            <TextInput
              accessibilityLabel="Cari produk"
              onChangeText={setSearch}
              placeholder="Cari produk..."
              style={[common.input, { backgroundColor: colors.white }]}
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
            {!!pending && <Text style={common.error}>Ada pembayaran yang belum pasti. Buka keranjang.</Text>}
          </View>
        }
        ListFooterComponent={fetching > 1 ? <Loading /> : undefined}
        ListEmptyComponent={error ? undefined : products && !fetching ? <EmptyState icon="box" title={search || category ? 'Produk tidak ditemukan' : 'Belum ada produk'} description={search || category ? 'Coba kata kunci atau kategori lain.' : 'Tambahkan produk lewat web.'} /> : <Loading />}
        onEndReached={() => paging.current.more && load(paging.current.page + 1)}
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
