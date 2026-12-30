import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { Icon } from '../../../components/Icon';
import { Loading } from '../../../components/Loading';
import { PageTitle } from '../../../components/PageTitle';
import { SearchInput } from '../../../components/SearchInput';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { usePaginatedList } from '../../../helpers/usePaginatedList';
import { common } from '../../../styles/common';
import { colors, radius, stats } from '../../../styles/theme';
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
            {fetching === 1 && !!rows?.length && <Loading />}
          </View>
        }
        ListFooterComponent={fetching > 1 ? <Loading /> : undefined}
        ListEmptyComponent={
          error ? undefined : rows && !fetching ? (
            <EmptyState
              icon="tags"
              title={search ? 'Kategori tidak ditemukan' : 'Belum ada kategori'}
              description={search ? 'Coba kata kunci lain.' : 'Kelompokkan produk agar lebih mudah dicari di kasir.'}
            />
          ) : (
            <Loading />
          )
        }
        renderItem={({ item }) => (
          <Card onPress={canEdit ? () => setOpen({ category: item }) : undefined} style={styles.card}>
            <View style={styles.row}>
              <View style={styles.iconBox}>
                <Icon name="tags" size={18} color={stats.purple} />
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <View style={styles.titleRow}>
                  <Text numberOfLines={1} style={[common.productName, { flexShrink: 1 }]}>
                    {item.name}
                  </Text>
                  <View
                    style={[
                      styles.statusDot,
                      { backgroundColor: item.is_active ? colors.success : colors.danger },
                    ]}
                  />
                </View>
                {!!item.description && (
                  <Text numberOfLines={2} style={common.muted}>
                    {item.description}
                  </Text>
                )}
                {!item.is_active && (
                  <View style={styles.badges}>
                    <Tag label="Tidak Aktif" severity="danger" />
                  </View>
                )}
              </View>
              {canEdit && <Icon name="chevronRight" size={12} color={colors.faint} />}
            </View>
          </Card>
        )}
      />
      {canCreate && (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Button title="Tambah Kategori" onPress={() => setOpen({})} />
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
  card: { paddingVertical: 14, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#f5f3ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 7, height: 7, borderRadius: radius.full },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  footer: {
    padding: 16,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderColor: colors.divider,
  },
});
