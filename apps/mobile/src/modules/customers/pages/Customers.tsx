import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePaginatedList } from '../../../helpers/usePaginatedList';
import { Card } from '../../../components/Card';
import { SearchInput } from '../../../components/SearchInput';
import { Button } from '../../../components/Button';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { PageTitle } from '../../../components/PageTitle';
import { Loading } from '../../../components/Loading';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';
import { CUSTOMER_CREATE } from '../../transaction/services/rbac';
import { CustomerFormSheet } from '../components/CustomerFormSheet';
import { useFocusEffect } from '../../../helpers/useFocusEffect';

type Customer = { id: string; name: string; phone?: string | null };

const PAGE_SIZE = 20;

export default function Customers() {
  const { outlet, request } = useAuth();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [adding, setAdding] = useState(false);

  const { rows: customers, error, fetching, load, loadMore } = usePaginatedList<Customer>(async (page) => {
    const { data } = await request<{ data: Customer[] }>(
      `/customers?page=${page}&limit=${PAGE_SIZE}${search ? `&search=${encodeURIComponent(search)}` : ''}`,
    );
    return { rows: data, more: data.length === PAGE_SIZE };
  });

  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => load(1), 300);
      return () => clearTimeout(timer);
    }, [outlet?.id, search]),
  );

  // Leaving the list: the message would be stale after an edit or delete elsewhere.
  useFocusEffect(useCallback(() => () => setNotice(''), []));

  // Search for the name, so the saved (or missing) customer is on screen.
  const show = (name: string, message: string) => {
    setAdding(false);
    setNotice(message);
    if (name === search) load(1);
    else setSearch(name);
  };

  const canCreate = !!outlet?.permissions.includes(CUSTOMER_CREATE);

  return (
    <View style={common.fill}>
      <FlatList
        data={customers ?? []}
        keyExtractor={(c) => c.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[common.page, { paddingBottom: canCreate ? 16 : Math.max(insets.bottom, 16) }]}
        refreshing={false}
        onRefresh={() => load(1)}
        onEndReached={loadMore}
        // An element, not a component, so the search box keeps focus across renders.
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <PageTitle title="Pelanggan" />
            <SearchInput
              label="Cari nama atau nomor"
              onChangeText={(text) => {
                setSearch(text);
                setNotice('');
              }}
              placeholder="Cari nama atau nomor..."
              value={search}
            />
            {!!notice && <Text accessibilityLiveRegion="polite" style={common.message}>{notice}</Text>}
            {!!error && <ErrorRetry message={`Pelanggan gagal dimuat. ${error}`} onRetry={() => load(1)} />}
            {fetching === 1 && !!customers?.length && <Loading />}
          </View>
        }
        ListFooterComponent={fetching > 1 ? <Loading /> : undefined}
        ListEmptyComponent={error ? undefined : customers && !fetching ? <EmptyState icon="users" title={search ? 'Pelanggan tidak ditemukan' : 'Belum ada pelanggan'} description={search ? 'Coba kata kunci lain.' : undefined} /> : <Loading />}
        renderItem={({ item }) => (
          <Card onPress={() => router.push(`/customers/${item.id}`)} style={styles.item}>
            <Text style={common.productName}>{item.name}</Text>
            <Text style={common.muted}>{item.phone || 'Tanpa nomor'}</Text>
          </Card>
        )}
      />
      {canCreate && (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Button title="+ Tambah Pelanggan" onPress={() => setAdding(true)} />
        </View>
      )}
      {adding && (
        <CustomerFormSheet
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
  footer: {
    padding: 16,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderColor: colors.divider,
  },
});
