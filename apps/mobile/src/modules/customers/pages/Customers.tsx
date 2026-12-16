import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../../../components/Button';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { PageTitle } from '../../../components/PageTitle';
import { Loading } from '../../../components/Loading';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';
import { CUSTOMER_CREATE } from '../../transaction/services/rbac';
import { AddCustomerSheet } from '../components/AddCustomerSheet';

type Customer = { id: string; name: string; phone?: string | null };

const PAGE_SIZE = 20;

export default function Customers() {
  const { outlet, request } = useAuth();
  const insets = useSafeAreaInsets();
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  // Page being fetched; 0 when idle.
  const [fetching, setFetching] = useState(0);
  const [notice, setNotice] = useState('');
  const [adding, setAdding] = useState(false);
  const paging = useRef({ page: 1, more: false, request: 0 });

  const load = async (page: number) => {
    const id = ++paging.current.request;
    paging.current.more = false;
    setError('');
    setFetching(page);
    try {
      const { data } = await request<{ data: Customer[] }>(
        `/customers?page=${page}&limit=${PAGE_SIZE}${search ? `&search=${encodeURIComponent(search)}` : ''}`,
      );
      // An older search answering late must not replace a newer one.
      if (id !== paging.current.request) return;
      paging.current = { page, more: data.length === PAGE_SIZE, request: id };
      setCustomers((list) => (page === 1 ? data : [...(list ?? []), ...data]));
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

  // Search for the name, so the saved (or missing) customer is on screen.
  const show = (name: string, message: string) => {
    setAdding(false);
    setNotice(message);
    if (name === search) load(1);
    else setSearch(name);
  };

  return (
    <View style={common.fill}>
      <FlatList
        data={customers ?? []}
        keyExtractor={(c) => c.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[common.page, { paddingBottom: Math.max(insets.bottom, 16) }]}
        refreshing={false}
        onRefresh={() => load(1)}
        onEndReached={() => paging.current.more && load(paging.current.page + 1)}
        // An element, not a component, so the search box keeps focus across renders.
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <PageTitle title="Pelanggan" />
            <TextInput
              accessibilityLabel="Cari nama atau nomor"
              onChangeText={(text) => {
                setSearch(text);
                setNotice('');
              }}
              placeholder="Cari nama atau nomor..."
              style={[common.input, { backgroundColor: colors.white }]}
              value={search}
            />
            {!!outlet?.permissions.includes(CUSTOMER_CREATE) && <Button title="Tambah Pelanggan" onPress={() => setAdding(true)} />}
            {!!notice && <Text accessibilityLiveRegion="polite" style={common.message}>{notice}</Text>}
            {!!error && <ErrorRetry message={`Pelanggan gagal dimuat. ${error}`} onRetry={() => load(1)} />}
            {fetching === 1 && !!customers?.length && <Loading />}
          </View>
        }
        ListFooterComponent={fetching > 1 ? <Loading /> : undefined}
        ListEmptyComponent={error ? undefined : customers && !fetching ? <EmptyState icon="users" title={search ? 'Pelanggan tidak ditemukan' : 'Belum ada pelanggan'} description={search ? 'Coba kata kunci lain.' : undefined} /> : <Loading />}
        renderItem={({ item }) => (
          <Pressable accessibilityRole="button" onPress={() => router.push(`/customers/${item.id}`)} style={[common.card, styles.item]}>
            <Text style={common.productName}>{item.name}</Text>
            <Text style={common.muted}>{item.phone || 'Tanpa nomor'}</Text>
          </Pressable>
        )}
      />
      {adding && (
        <AddCustomerSheet
          onClose={() => setAdding(false)}
          onSaved={(name) => show(name, `${name} ditambahkan.`)}
          onUnknown={(name) => show(name, 'Jawaban server tidak diterima. Cek daftar di bawah sebelum menambah lagi.')}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  item: { paddingVertical: 14, gap: 4 },
});
