import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useAuth } from './lib/auth';
import * as cart from './lib/cart';
import { useCart } from './lib/cart-context';
import { OptionDialog } from './OptionDialog';
import { Button, Chip, styles } from './ui';

type Category = { id: string; name: string };
const PAGE_SIZE = 20;

export function ProductList() {
  const { outlet, request } = useAuth();
  const { lines, discount, pending, add } = useCart();
  const [products, setProducts] = useState<cart.Product[]>([]);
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
      setProducts((list) => (page === 1 ? data : [...list, ...data]));
      setError('');
    } catch (e) {
      if (id === paging.current.request) setError(e instanceof Error ? e.message : String(e));
    }
  };

  // Also reloads on return, so stock is current after a sale.
  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => load(1), 300);
      return () => clearTimeout(timer);
    }, [outlet?.id, search, category]),
  );

  useEffect(() => {
    if (!outlet?.permissions.includes('category.read')) return;
    request<Category[]>('/products/categories/active/list')
      .then(setCategories)
      .catch(() => {});
  }, [outlet?.id]);

  const count = lines.reduce((sum, l) => sum + l.qty, 0);
  const { total } = cart.totals(lines, discount);

  const press = (product: cart.Product) => {
    if (product.product_option_groups?.length) setConfiguring(product);
    else add(product);
  };

  return (
    <View style={styles.screen}>
      <TextInput
        accessibilityLabel="Cari produk"
        onChangeText={setSearch}
        placeholder="Cari produk"
        style={styles.input}
        value={search}
      />
      {categories.length > 0 && (
        <ScrollView horizontal style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8 }}>
          <Chip label="Semua" selected={!category} onPress={() => setCategory('')} />
          {categories.map((c) => (
            <Chip key={c.id} label={c.name} selected={category === c.id} onPress={() => setCategory(c.id)} />
          ))}
        </ScrollView>
      )}
      {!!error && <Text style={styles.error}>{error}</Text>}
      {!!pending && <Text style={styles.error}>Ada pembayaran yang belum pasti. Buka keranjang.</Text>}
      <FlatList
        data={products.filter((p) => p.is_active !== false)}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={<Text style={styles.message}>Tidak ada produk.</Text>}
        onEndReached={() => paging.current.more && load(paging.current.page + 1)}
        renderItem={({ item }) => {
          const inCart = cart.qtyInCart(lines, item.id);
          const soldOut = item.stock_qty - inCart <= 0;
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: soldOut || !!pending }}
              disabled={soldOut || !!pending}
              onPress={() => press(item)}
              style={[styles.row, styles.line, soldOut && styles.disabled]}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.message}>{item.name}</Text>
                <Text>
                  {cart.rupiah(item.price)} · {soldOut ? 'habis' : `stok ${item.stock_qty}`}
                </Text>
              </View>
              {inCart > 0 && <Text style={styles.bold}>{inCart}</Text>}
            </Pressable>
          );
        }}
      />
      <Button
        title={count ? `Keranjang (${count}) · ${cart.rupiah(total)}` : 'Keranjang kosong'}
        disabled={!count && !pending}
        onPress={() => router.push('/cart')}
      />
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
