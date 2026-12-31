import { Redirect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { Loading } from '../../../components/Loading';
import { PageTitle } from '../../../components/PageTitle';
import { SearchInput } from '../../../components/SearchInput';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import { rupiah } from '../../../helpers/format';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { usePaginatedList } from '../../../helpers/usePaginatedList';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';
import { SupplierFormSheet } from '../components/SupplierFormSheet';
import { getPayables, type Payables, type Supplier } from '../services/api';
import { CREATE, READ } from '../services/rbac';

const PAGE_SIZE = 20;

export default function Suppliers() {
  const { outlet, request } = useAuth();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Supplier | 'new' | null>(null);
  const [error, setError] = useState('');
  // What this outlet owes, by supplier.
  const [debts, setDebts] = useState(new Map<string | null, Payables['suppliers'][number]>());
  const allowed = !!outlet?.permissions.includes(READ);
  const canCreate = !!outlet?.permissions.includes(CREATE);

  const list = usePaginatedList<Supplier>(async (page) => {
    const { data, meta } = await request<{ data: Supplier[]; meta: { totalPages: number } }>(
      `/suppliers?page=${page}&limit=${PAGE_SIZE}${search.trim() ? `&search=${encodeURIComponent(search.trim())}` : ''}`,
    );
    return { rows: data, more: page < meta.totalPages };
  });

  useFocusEffect(
    useCallback(() => {
      if (!allowed) return;
      const timer = setTimeout(() => list.load(1), 300);
      return () => clearTimeout(timer);
    }, [outlet?.id, search]),
  );

  useFocusEffect(
    useCallback(() => {
      if (!allowed || !outlet) return;
      getPayables(request, outlet.id)
        .then(({ suppliers }) => setDebts(new Map(suppliers.map((s) => [s.supplier_id, s]))))
        .catch(() => setError('Utang gagal dimuat.'));
    }, [outlet?.id]),
  );

  if (!allowed) return <Redirect href="/" />;

  // Reversible, so no confirmation.
  const toggle = async (item: Supplier) => {
    setError('');
    try {
      await request(`/suppliers/${item.id}`, { method: 'PATCH', body: { is_active: !item.is_active } });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    list.load(1);
  };

  const { rows } = list;
  return (
    <View style={common.fill}>
      <FlatList
        data={rows ?? []}
        keyExtractor={(s) => s.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[common.page, { paddingBottom: canCreate ? 16 : Math.max(insets.bottom, 16) }]}
        refreshing={false}
        onRefresh={() => list.load(1)}
        onEndReached={list.loadMore}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <PageTitle title="Supplier" />
            <SearchInput label="Cari nama atau nomor telepon" placeholder="Cari nama atau nomor telepon..." value={search} onChangeText={setSearch} />
            {!!error && <ErrorText>{error}</ErrorText>}
            {!!list.error && <ErrorRetry message={`Supplier gagal dimuat. ${list.error}`} onRetry={() => list.load(1)} />}
          </View>
        }
        ListFooterComponent={list.fetching > 1 ? <Loading /> : undefined}
        ListEmptyComponent={
          list.error ? undefined : rows && !list.fetching ? (
            <EmptyState
              icon="truck"
              title={search ? 'Supplier tidak ditemukan' : 'Belum ada supplier'}
              description={search ? 'Coba kata kunci lain.' : 'Simpan supplier untuk mencatat pembelian tempo dan utangnya.'}
            />
          ) : (
            <Loading />
          )
        }
        renderItem={({ item }) => {
          const debt = debts.get(item.id);
          return (
            <Card>
              <View style={common.between}>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text numberOfLines={1} style={common.productName}>{item.name}</Text>
                  <Text numberOfLines={1} style={common.muted}>
                    {[item.phone, item.note].filter(Boolean).join(' · ') || 'Tanpa nomor telepon'}
                  </Text>
                  {!!debt?.debt && (
                    <Text style={[common.muted, !!debt.overdue && { color: colors.danger }]}>
                      Utang {rupiah(debt.debt)}
                      {debt.overdue ? ` · ${rupiah(debt.overdue)} lewat jatuh tempo` : ''}
                    </Text>
                  )}
                </View>
                {!item.is_active && <Tag label="Nonaktif" severity="secondary" />}
              </View>
              {canCreate && (
                <View style={common.chips}>
                  <Button small variant="secondary" title="Ubah" onPress={() => setEditing(item)} />
                  <Button
                    small
                    variant={item.is_active ? 'danger' : 'outline'}
                    title={item.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                    onPress={() => toggle(item)}
                  />
                </View>
              )}
            </Card>
          );
        }}
      />
      {canCreate && (
        <View style={[common.header, { padding: 16, paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Button title="Tambah Supplier" onPress={() => setEditing('new')} />
        </View>
      )}
      {editing && (
        <SupplierFormSheet
          supplier={editing === 'new' ? undefined : editing}
          onClose={() => {
            setEditing(null);
            list.load(1);
          }}
          onSaved={() => {
            setEditing(null);
            list.load(1);
          }}
        />
      )}
    </View>
  );
}
