import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { PageTitle } from '../../../components/PageTitle';
import { Tag } from '../../../components/Tag';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';
import type { Product } from '../../cashier/helpers/cart';
import { AdjustSheet } from '../components/AdjustSheet';
import { ADJUST } from '../services/rbac';

const PAGE_SIZE = 20;

export default function Stock() {
  const { outlet, request } = useAuth();
  const insets = useSafeAreaInsets();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  // Page being fetched; 0 when idle.
  const [fetching, setFetching] = useState(0);
  const [notice, setNotice] = useState('');
  const [adjusting, setAdjusting] = useState<Product | null>(null);
  const [checking, setChecking] = useState(false);
  const paging = useRef({ page: 1, more: false, request: 0 });
  const canAdjust = !!outlet?.permissions.includes(ADJUST);

  const load = async (page: number) => {
    const id = ++paging.current.request;
    paging.current.more = false;
    setError('');
    setFetching(page);
    try {
      const { data } = await request<{ data: Product[] }>(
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

  const setStock = (id: string, stock_qty: number) =>
    setProducts((list) => list?.map((p) => (p.id === id ? { ...p, stock_qty } : p)) ?? null);

  // Show what the server really holds before the user can try again.
  const recheck = async (product: Product) => {
    setAdjusting(null);
    const lost = 'Jawaban server tidak diterima.';
    setChecking(true);
    try {
      const { stock_qty } = await request<Product>(`/products/${product.id}?outlet_id=${outlet?.id}`);
      setStock(product.id, stock_qty);
      setNotice(`${lost} Stok ${product.name} sekarang ${stock_qty}. Cek dulu sebelum mengulang.`);
    } catch {
      setNotice(`${lost} Cek stok ${product.name} dulu sebelum mengulang.`);
      load(1);
    }
    setChecking(false);
  };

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
            <PageTitle title="Stok" />
            <TextInput
              accessibilityLabel="Cari produk"
              onChangeText={setSearch}
              placeholder="Cari produk..."
              style={[common.input, { backgroundColor: colors.white }]}
              value={search}
            />
            {!!notice && <Text accessibilityLiveRegion="polite" style={common.error}>{notice}</Text>}
            {!!error && <ErrorRetry message={`Stok gagal dimuat. ${error}`} onRetry={() => load(1)} />}
            {fetching === 1 && !!products?.length && <Loading />}
          </View>
        }
        ListFooterComponent={fetching > 1 ? <Loading /> : undefined}
        ListEmptyComponent={error ? undefined : products && !fetching ? <EmptyState icon="box" title={search ? 'Produk tidak ditemukan' : 'Belum ada produk'} description={search ? 'Coba kata kunci lain.' : 'Tambahkan produk lewat web.'} /> : <Loading />}
        renderItem={({ item }) => {
          const soldOut = item.stock_qty <= 0;
          const low = !soldOut && item.stock_qty <= (item.min_stock ?? 0);
          return (
            <Pressable
              accessibilityRole={canAdjust ? 'button' : undefined}
              disabled={!canAdjust}
              onPress={() => {
                setNotice('');
                setAdjusting(item);
              }}
              style={[common.card, styles.item]}
            >
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={common.productName}>{item.name}</Text>
                <Text style={common.muted}>{item.product_categories?.name ?? '-'}</Text>
                {(soldOut || low) && <Tag label={soldOut ? 'Habis' : 'Stok Menipis'} severity={soldOut ? 'danger' : 'warn'} />}
              </View>
              <Text accessibilityLabel={`Stok ${item.stock_qty}`} style={common.price}>{item.stock_qty}</Text>
            </Pressable>
          );
        }}
      />
      <LoadingOverlay visible={checking} label="Memeriksa stok..." />
      {adjusting && (
        <AdjustSheet
          product={adjusting}
          onClose={() => setAdjusting(null)}
          onSaved={(stock) => {
            setStock(adjusting.id, stock);
            setAdjusting(null);
          }}
          onUnknown={() => recheck(adjusting)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
});
