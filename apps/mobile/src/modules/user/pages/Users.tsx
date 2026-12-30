import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '../../../components/Avatar';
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
import { colors, radius } from '../../../styles/theme';
import { CREATE } from '../services/rbac';

type Row = { id: string; name: string; email: string; avatar?: string | null; is_active: boolean };

const PAGE_SIZE = 20;

export default function Users() {
  const { session, outlet, request } = useAuth();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');

  const { rows, error, fetching, load, loadMore } = usePaginatedList<Row>(async (page) => {
    const { data } = await request<{ data: Row[] }>(`/users?page=${page}&limit=${PAGE_SIZE}${search ? `&search=${encodeURIComponent(search)}` : ''}`);
    return { rows: data, more: data.length === PAGE_SIZE };
  });

  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => load(1), 300);
      return () => clearTimeout(timer);
    }, [search]),
  );

  const canCreate = !!outlet?.permissions.includes(CREATE);

  return (
    <View style={common.fill}>
      <FlatList
        data={rows ?? []}
        keyExtractor={(u) => u.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[common.page, { paddingBottom: canCreate ? 16 : Math.max(insets.bottom, 16) }]}
        refreshing={false}
        onRefresh={() => load(1)}
        onEndReached={loadMore}
        // An element, not a component, so the search box keeps focus across renders.
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <PageTitle title="Pengguna" />
            <SearchInput label="Cari nama atau email" onChangeText={setSearch} placeholder="Cari nama atau email..." value={search} />
            {!!error && <ErrorRetry message={`Pengguna gagal dimuat. ${error}`} onRetry={() => load(1)} />}
            {fetching === 1 && !!rows?.length && <Loading />}
          </View>
        }
        ListFooterComponent={fetching > 1 ? <Loading /> : undefined}
        ListEmptyComponent={
          error ? undefined : rows && !fetching ? (
            <EmptyState
              icon="users"
              title={search ? 'Pengguna tidak ditemukan' : 'Belum ada pengguna'}
              description={search ? 'Coba kata kunci lain.' : 'Tambahkan akun staf untuk mulai mengatur akses per outlet.'}
            />
          ) : (
            <Loading />
          )
        }
        renderItem={({ item }) => {
          const isSelf = item.id === session?.userId;
          return (
            <Card
              onPress={() => router.push(`/users/${item.id}`)}
              style={[styles.card, isSelf && styles.selfCard]}
            >
              <View style={styles.row}>
                <Avatar uri={item.avatar} name={item.name} size={48} round />
                <View style={{ flex: 1, gap: 4 }}>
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
                  <Text numberOfLines={1} style={common.muted}>{item.email}</Text>
                  {(isSelf || !item.is_active) && (
                    <View style={styles.badges}>
                      {isSelf && <Tag label="Anda" severity="info" />}
                      {!item.is_active && <Tag label="Tidak Aktif" severity="danger" />}
                    </View>
                  )}
                </View>
                <Icon name="chevronRight" size={12} color={colors.faint} />
              </View>
            </Card>
          );
        }}
      />
      {canCreate && (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Button title="Tambah Pengguna" onPress={() => router.push('/users/new')} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 14, paddingHorizontal: 14, borderWidth: 1, borderColor: 'transparent' },
  selfCard: { borderColor: colors.primary50, backgroundColor: colors.primary25 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 7, height: 7, borderRadius: radius.full },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  footer: {
    padding: 16,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderColor: colors.divider,
  },
});
