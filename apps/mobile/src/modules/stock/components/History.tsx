import { useCallback, useState, type ReactElement } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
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
import { colors, font, radius, tags } from '../../../styles/theme';
import { REASONS } from '../helpers/adjust';
import { ADJUST } from '../services/rbac';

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
const LABELS: Record<string, string> = {
  ...Object.fromEntries([...REASONS.increase, ...REASONS.decrease].map((r) => [r.value, r.label])),
  sale: 'Penjualan',
  sale_cancel: 'Penjualan dibatalkan',
  purchase: 'Pembelian',
  purchase_cancel: 'Pembelian dibatalkan',
};

/** Stock movements at the active outlet. */
export function History({ header }: { header: ReactElement }) {
  const { outlet, request } = useAuth();
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const canAdjust = !!outlet?.permissions.includes(ADJUST);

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
      contentContainerStyle={[common.page, { paddingBottom: canAdjust ? 16 : Math.max(insets.bottom, 16) }]}
      refreshing={false}
      onRefresh={() => load(1)}
      onEndReached={loadMore}
      ListHeaderComponent={
        <View style={{ gap: 12 }}>
          {header}
          <SearchInput label="Cari riwayat" onChangeText={setSearch} placeholder="Cari produk atau alasan..." value={search} />
          {!!error && <ErrorRetry message={`Riwayat gagal dimuat. ${error}`} onRetry={() => load(1)} />}
          {fetching === 1 && !!rows?.length && <Loading />}
        </View>
      }
      ListFooterComponent={fetching > 1 ? <Loading /> : undefined}
      ListEmptyComponent={
        error ? undefined : rows && !fetching ? (
          <EmptyState
            icon="clock"
            title={search ? 'Riwayat tidak ditemukan' : 'Belum ada riwayat stok'}
            description={search ? 'Coba kata kunci lain.' : 'Perubahan stok dari penjualan, penyesuaian, dan opname akan tercatat di sini.'}
          />
        ) : (
          <Loading />
        )
      }
      renderItem={({ item }) => {
        const negative = item.change_qty < 0;
        const deltaTone = negative ? tags.danger : tags.success;
        const deltaText = item.change_qty > 0 ? `+${item.change_qty}` : String(item.change_qty);
        return (
          <Card style={styles.card}>
            <View style={styles.row}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text numberOfLines={1} style={common.productName}>{item.products?.name ?? '-'}</Text>
                <Text numberOfLines={1} style={common.muted}>
                  {LABELS[item.reason] ?? item.reason} · {dateTime(item.created_at)}
                </Text>
              </View>
              <View style={styles.deltaCol}>
                <View style={[styles.deltaBadge, { backgroundColor: deltaTone.bg }]}>
                  <Text style={[styles.deltaText, { color: deltaTone.fg }]}>{deltaText}</Text>
                </View>
                {item.stock_after != null && <Text style={styles.afterText}>Jadi {item.stock_after}</Text>}
              </View>
            </View>
            {!!item.note && (
              <View style={styles.noteBox}>
                <Text style={common.muted}>{item.note}</Text>
              </View>
            )}
          </Card>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 13, paddingHorizontal: 14, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  deltaCol: { alignItems: 'flex-end', gap: 2 },
  deltaBadge: { minWidth: 44, paddingVertical: 4, paddingHorizontal: 10, borderRadius: radius.md, alignItems: 'center' },
  deltaText: { fontSize: font.body, fontWeight: '700' },
  afterText: { fontSize: 11, color: colors.faint },
  noteBox: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: radius.md,
    backgroundColor: colors.imageBg,
    borderLeftWidth: 3,
    borderLeftColor: colors.divider,
  },
});
