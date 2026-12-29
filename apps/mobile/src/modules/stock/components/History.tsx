import { useCallback, useState, type ReactElement } from 'react';
import { FlatList, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { Loading } from '../../../components/Loading';
import { SearchInput } from '../../../components/SearchInput';
import { useAuth } from '../../../helpers/auth';
import { dateTime } from '../../../helpers/format';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { usePaginatedList } from '../../../helpers/usePaginatedList';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';
import { REASONS } from '../helpers/adjust';

type Movement = {
  id: string;
  change_qty: number;
  stock_after?: number | null;
  reason: string;
  note?: string | null;
  created_at: string;
  products?: { name: string } | null;
};

const PAGE_SIZE = 20;
const LABELS = Object.fromEntries([...REASONS.increase, ...REASONS.decrease].map((r) => [r.value, r.label]));

/** Stock movements at the active outlet. */
export function History({ header }: { header: ReactElement }) {
  const { outlet, request } = useAuth();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');

  const { rows, error, fetching, load, loadMore } = usePaginatedList<Movement>(async (page) => {
    const { data } = await request<{ data: Movement[] }>(
      `/stock/logs?outlet_id=${outlet?.id}&page=${page}&limit=${PAGE_SIZE}${search ? `&search=${encodeURIComponent(search)}` : ''}`,
    );
    return { rows: data, more: data.length === PAGE_SIZE };
  });

  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => load(1), 300);
      return () => clearTimeout(timer);
    }, [outlet?.id, search]),
  );

  return (
    <FlatList
      style={common.fill}
      data={rows ?? []}
      keyExtractor={(m) => m.id}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[common.page, { paddingBottom: Math.max(insets.bottom, 16) }]}
      refreshing={false}
      onRefresh={() => load(1)}
      onEndReached={loadMore}
      ListHeaderComponent={
        <View style={{ gap: 12 }}>
          {header}
          <SearchInput label="Cari riwayat" onChangeText={setSearch} placeholder="Cari produk atau alasan..." value={search} />
          {!!error && <ErrorRetry message={`Riwayat gagal dimuat. ${error}`} onRetry={() => load(1)} />}
        </View>
      }
      ListFooterComponent={fetching > 1 ? <Loading /> : undefined}
      ListEmptyComponent={error ? undefined : rows && !fetching ? <EmptyState icon="list" title={search ? 'Riwayat tidak ditemukan' : 'Belum ada riwayat stok'} /> : <Loading />}
      renderItem={({ item }) => (
        <Card>
          <View style={common.between}>
            <Text style={[common.productName, { flex: 1 }]}>{item.products?.name ?? '-'}</Text>
            <Text style={[common.price, { color: item.change_qty < 0 ? colors.danger : colors.primary }]}>
              {item.change_qty > 0 ? `+${item.change_qty}` : item.change_qty}
            </Text>
          </View>
          <Text style={common.muted}>
            {LABELS[item.reason] ?? item.reason} · {dateTime(item.created_at)}
            {item.stock_after != null && ` · stok jadi ${item.stock_after}`}
          </Text>
          {!!item.note && <Text style={common.message}>{item.note}</Text>}
        </Card>
      )}
    />
  );
}
