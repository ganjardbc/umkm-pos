import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Text, View } from 'react-native';

import { usePaginatedList } from '../../../helpers/usePaginatedList';
import { Button } from '../../../components/Button';
import { useDrawer } from '../../cash-session/hooks/useDrawer';
import { CASH_SESSION_READ } from '../../cash-session/services/rbac';
import { ErrorText } from '../../../components/ErrorText';
import { SearchInput } from '../../../components/SearchInput';
import { Loading } from '../../../components/Loading';
import { useAuth } from '../../../helpers/auth';
import * as cart from '../helpers/cart';
import { useCart } from '../stores/cart-context';
import { OptionDialog } from './OptionDialog';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { PageTitle } from '../../../components/PageTitle';
import { CartBar } from './CartBar';
import { ProductCard } from './ProductCard';
import { common } from '../../../styles/common';
import { useCategoryFilter } from '../hooks/useCategoryFilter';
import { useFocusEffect } from '../../../helpers/useFocusEffect';

const PAGE_SIZE = 20;

export function ProductList() {
  const { outlet, request } = useAuth();
  // Outlets that sell without opening a cashier have no drawer session to manage.
  const { drawer } = useDrawer();
  const { lines, discount, pending, addTo, add } = useCart();
  const [search, setSearch] = useState('');
  const { category, chips, reload: reloadCategories } = useCategoryFilter();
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
            <View style={common.between}>
              <PageTitle title="Kasir" />
              {drawer?.required && outlet?.permissions.includes(CASH_SESSION_READ) && (
                <Button small title="Laci" icon="wallet" variant="outline" onPress={() => router.push('/cash-session')} />
              )}
            </View>
            <SearchInput
              label="Cari produk"
              onChangeText={setSearch}
              placeholder="Cari produk..."
              value={search}
            />
            {chips}
            {!!error && <ErrorRetry message={`Produk gagal dimuat. ${error}`} onRetry={() => { load(1); reloadCategories(); }} />}
            {fetching === 1 && !!products?.length && <Loading />}
            {!!addTo && <Text style={common.message}>Menambah item ke pesanan {addTo.label}. Buka keranjang untuk mengirim atau membatalkan.</Text>}
            {!!pending && <ErrorText>Ada pembayaran yang belum pasti. Buka keranjang.</ErrorText>}
          </View>
        }
        ListFooterComponent={fetching > 1 ? <Loading /> : undefined}
        ListEmptyComponent={error ? undefined : products && !fetching ? <EmptyState icon="box" title={search || category ? 'Produk tidak ditemukan' : 'Belum ada produk'} description={search || category ? 'Coba kata kunci atau kategori lain.' : 'Tambahkan produk dari Home, menu Produk.'} /> : <Loading />}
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
