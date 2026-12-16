import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Image, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useAuth } from '../../../helpers/auth';
import * as cart from '../helpers/cart';
import { useCart } from '../stores/cart-context';
import { OptionDialog } from './OptionDialog';
import { colors } from '../../../styles/theme';
import { Button } from '../../../components/Button';
import { common } from '../../../styles/common';
import { Tag } from '../../../components/Tag';
import { CATEGORY_READ } from '../services/rbac';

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
    if (!outlet?.permissions.includes(CATEGORY_READ)) return;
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
    <View style={common.appScreen}>
      <TextInput
        accessibilityLabel="Cari produk"
        onChangeText={setSearch}
        placeholder="Cari produk..."
        style={[common.input, { backgroundColor: colors.white }]}
        value={search}
      />
      {categories.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ gap: 8 }}>
          {[{ id: '', name: 'Semua Kategori' }, ...categories].map((c) => (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              accessibilityState={{ selected: category === c.id }}
              hitSlop={8}
              onPress={() => setCategory(c.id)}
            >
              <Tag label={c.name} severity={category === c.id ? 'success' : 'secondary'} />
            </Pressable>
          ))}
        </ScrollView>
      )}
      {!!error && (
        <View>
          <Text style={common.error}>Produk gagal dimuat. {error}</Text>
          <Button title="Coba Lagi" variant="text" onPress={() => load(1)} />
        </View>
      )}
      {!!pending && <Text style={common.error}>Ada pembayaran yang belum pasti. Buka keranjang.</Text>}
      <FlatList
        data={products.filter((p) => p.is_active !== false)}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        numColumns={2}
        columnWrapperStyle={{ gap: 12 }}
        contentContainerStyle={{ gap: 12, padding: 4 }}
        ListEmptyComponent={error ? undefined : <Text style={[common.muted, { textAlign: 'center' }]}>Produk tidak ditemukan.</Text>}
        onEndReached={() => paging.current.more && load(paging.current.page + 1)}
        renderItem={({ item }) => {
          const inCart = cart.qtyInCart(lines, item.id);
          const soldOut = item.stock_qty - inCart <= 0;
          const low = !soldOut && item.stock_qty <= (item.min_stock ?? 0);
          return (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: soldOut || !!pending }}
              disabled={soldOut || !!pending}
              onPress={() => press(item)}
              style={[common.card, common.gridCard, soldOut && common.disabled]}
            >
              <View>
                {item.thumbnail ? (
                  <Image source={{ uri: item.thumbnail }} style={common.productImage} />
                ) : (
                  <View style={common.productImage} />
                )}
                {(soldOut || low) && (
                  <View style={{ position: 'absolute', top: 0, right: 0 }}>
                    <Tag label={soldOut ? 'Habis' : 'Stok Menipis'} severity={soldOut ? 'danger' : 'warn'} />
                  </View>
                )}
                {!!item.product_option_groups?.length && (
                  <View style={{ position: 'absolute', bottom: 8, left: 8 }}>
                    <Tag label="Ada pilihan" severity="info" />
                  </View>
                )}
              </View>
              <Text numberOfLines={1} style={common.productName}>{item.name}</Text>
              <View style={common.between}>
                <Text numberOfLines={1} style={[common.muted, { flex: 1 }]}>{item.product_categories?.name ?? '-'}</Text>
                </View>
              <Text style={common.muted}>Stok: {item.stock_qty}</Text>
              <View style={common.between}>
                <Text style={common.price}>{cart.rupiah(item.price)}</Text>
                {inCart > 0 && <Tag label={`${inCart}×`} severity="success" />}
              </View>
            </Pressable>
          );
        }}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Buka keranjang, ${count} item, ${cart.rupiah(total)}`}
        accessibilityState={{ disabled: !count && !pending }}
        disabled={!count && !pending}
        onPress={() => router.push('/cart')}
        style={[common.card, common.cartBar]}
      >
        <View style={{ gap: 4 }}>
          <Text style={common.muted}>Keranjang Outlet</Text>
          <Text style={common.productName}>
            {count} Item  |  <Text style={!!total && { color: colors.primary }}>{cart.rupiah(total)}</Text>
          </Text>
        </View>
        <View style={common.round}>
          <Text style={common.roundText}>→</Text>
        </View>
      </Pressable>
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
