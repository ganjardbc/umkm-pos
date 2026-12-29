import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { Loading } from '../../../components/Loading';
import { PageTitle } from '../../../components/PageTitle';
import { SearchInput } from '../../../components/SearchInput';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { usePaginatedList } from '../../../helpers/usePaginatedList';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';
import { CategorySheet, type Category } from '../components/CategorySheet';
import { CATEGORY_CREATE, CATEGORY_DELETE, CATEGORY_UPDATE } from '../services/rbac';

const PAGE_SIZE = 20;

export default function Categories() {
  const { outlet, request } = useAuth();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  // null: closed. An empty object: adding.
  const [open, setOpen] = useState<{ category?: Category } | null>(null);
  const can = (code: string) => !!outlet?.permissions.includes(code);
  const canEdit = can(CATEGORY_UPDATE) || can(CATEGORY_DELETE);
  const canCreate = can(CATEGORY_CREATE);

  const { rows, error, fetching, load, loadMore } = usePaginatedList<Category>(async (page) => {
    const { data } = await request<{ data: Category[] }>(
      `/products/categories?page=${page}&limit=${PAGE_SIZE}${search ? `&search=${encodeURIComponent(search)}` : ''}`,
    );
    return { rows: data, more: data.length === PAGE_SIZE };
  });

  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => load(1), 300);
      return () => clearTimeout(timer);
    }, [search]),
  );

  return (
    <View style={common.fill}>
      <FlatList
        data={rows ?? []}
        keyExtractor={(c) => c.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[common.page, { paddingBottom: canCreate ? 16 : Math.max(insets.bottom, 16) }]}
        refreshing={false}
        onRefresh={() => load(1)}
        onEndReached={loadMore}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <PageTitle title="Kategori" />
            <SearchInput label="Cari kategori" onChangeText={setSearch} placeholder="Cari kategori..." value={search} />
            {!!error && <ErrorRetry message={`Kategori gagal dimuat. ${error}`} onRetry={() => load(1)} />}
          </View>
        }
        ListFooterComponent={fetching > 1 ? <Loading /> : undefined}
        ListEmptyComponent={error ? undefined : rows && !fetching ? <EmptyState icon="box" title={search ? 'Kategori tidak ditemukan' : 'Belum ada kategori'} /> : <Loading />}
        renderItem={({ item }) => (
          <Card onPress={canEdit ? () => setOpen({ category: item }) : undefined}>
            <View style={common.between}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={common.productName}>{item.name}</Text>
                {!!item.description && <Text style={common.muted}>{item.description}</Text>}
              </View>
              <Tag label={item.is_active ? 'Aktif' : 'Tidak Aktif'} severity={item.is_active ? 'success' : 'danger'} />
            </View>
          </Card>
        )}
      />
      {canCreate && (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Button title="+ Tambah Kategori" onPress={() => setOpen({})} />
        </View>
      )}
      {open && (
        <CategorySheet
          category={open.category}
          onClose={() => setOpen(null)}
          onDone={() => {
            setOpen(null);
            load(1);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    padding: 16,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderColor: colors.divider,
  },
});
