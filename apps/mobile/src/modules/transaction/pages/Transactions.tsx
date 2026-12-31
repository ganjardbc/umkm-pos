import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { FilterChips } from '../../../components/FilterChips';
import { Icon } from '../../../components/Icon';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { PageTitle } from '../../../components/PageTitle';
import { SearchInput } from '../../../components/SearchInput';
import { Tabs } from '../../../components/Tabs';
import { useAuth } from '../../../helpers/auth';
import { sameDay } from '../../../helpers/calendar';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { usePaginatedList } from '../../../helpers/usePaginatedList';
import { common } from '../../../styles/common';
import { colors, font, radius } from '../../../styles/theme';
import { isTracked } from '../helpers/order';
import { PayOrderSheet } from '../components/PayOrderSheet';
import { TransactionCard, type TransactionRow } from '../components/TransactionCard';
import {
  EMPTY_TRANSACTION_FILTERS,
  PAYMENT_FILTERS,
  SOURCE_FILTERS,
  TransactionFilterSheet,
  type TableOption,
  type TransactionFilters,
} from '../components/TransactionFilterSheet';
import { TABLE_READ } from '../services/rbac';

const PAGE_SIZE = 20;

type Tab = 'active' | 'cancelled';

const ORDER_FILTERS = [
  { value: '', label: 'Semua' },
  { value: 'menunggu_konfirmasi', label: 'Menunggu' },
  { value: 'diterima,diproses,sampai', label: 'Berjalan' },
  { value: 'selesai', label: 'Selesai' },
];

const shortDate = (d: Date) => d.toLocaleDateString('id-ID', { dateStyle: 'medium' });

const endOfDayIso = (d: Date) => {
  const end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
  return end.toISOString();
};

export default function Transactions() {
  const { outlet, request } = useAuth();
  const [tab, setTab] = useState<Tab>('active');
  const [search, setSearch] = useState('');
  const [orderStatus, setOrderStatus] = useState('');
  const [filters, setFilters] = useState<TransactionFilters>(EMPTY_TRANSACTION_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);
  const [tables, setTables] = useState<TableOption[]>([]);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [paying, setPaying] = useState<TransactionRow | null>(null);
  // The list carries the outlet's setting; kept so an empty result does not bring the chips back.
  const [tracked, setTracked] = useState(true);

  useEffect(() => {
    setTracked(true);
    setOrderStatus('');
    setPaying(null);
    if (!outlet?.id || !outlet.permissions.includes(TABLE_READ)) {
      setTables([]);
      return;
    }
    request<TableOption[]>(`/outlets/${outlet.id}/tables?active_only=true`)
      .then(setTables)
      .catch(() => setTables([]));
  }, [outlet?.id]);

  const { rows, error, fetching, load, loadMore, reset } = usePaginatedList<TransactionRow>(async (page) => {
    const startIso = filters.period.from ? filters.period.from.toISOString() : '';
    const endIso = filters.period.to
      ? endOfDayIso(filters.period.to)
      : filters.period.from
        ? endOfDayIso(filters.period.from)
        : '';

    const query = [
      `outlet_id=${outlet?.id}`,
      `page=${page}`,
      `limit=${PAGE_SIZE}`,
      `is_cancelled=${tab === 'cancelled'}`,
      tab === 'active' && orderStatus && `order_status=${encodeURIComponent(orderStatus)}`,
      filters.paymentMethod && `payment_method=${encodeURIComponent(filters.paymentMethod)}`,
      filters.orderSource && `order_source=${encodeURIComponent(filters.orderSource)}`,
      filters.tableId && `table_id=${filters.tableId}`,
      startIso && `start_date=${encodeURIComponent(startIso)}`,
      endIso && `end_date=${encodeURIComponent(endIso)}`,
      search.trim() && `search=${encodeURIComponent(search.trim())}`,
    ]
      .filter(Boolean)
      .join('&');
    const { data } = await request<{ data: TransactionRow[] }>(`/transactions?${query}`);
    if (data[0]) setTracked(isTracked(data[0]));
    return { rows: data, more: data.length === PAGE_SIZE };
  });

  useFocusEffect(
    useCallback(() => {
      reset();
      setActionError('');
      const timer = setTimeout(() => load(1), 300);
      return () => clearTimeout(timer);
    }, [outlet?.id, tab, search, orderStatus, filters]),
  );

  const advance = async (id: string, order_status: string) => {
    setBusy(true);
    setActionError('');
    try {
      await request(`/transactions/${id}/status`, { method: 'PATCH', body: { order_status } });
    } catch (e) {
      setActionError(`Gagal memperbarui status. ${e instanceof Error ? e.message : e}`);
    }
    // Reloaded either way, to show what the server holds now.
    await load(1);
    setBusy(false);
  };

  const activeTags: { key: string; label: string; clear: () => void }[] = [];
  if (filters.period.from) {
    const periodLabel =
      filters.period.to && !sameDay(filters.period.from, filters.period.to)
        ? `${shortDate(filters.period.from)} – ${shortDate(filters.period.to)}`
        : shortDate(filters.period.from);
    activeTags.push({
      key: 'period',
      label: periodLabel,
      clear: () => setFilters((prev) => ({ ...prev, period: { from: null, to: null } })),
    });
  }
  if (filters.paymentMethod) {
    const label = PAYMENT_FILTERS.find((p) => p.value === filters.paymentMethod)?.label ?? filters.paymentMethod;
    activeTags.push({
      key: 'payment',
      label,
      clear: () => setFilters((prev) => ({ ...prev, paymentMethod: '' })),
    });
  }
  if (filters.orderSource) {
    const label = SOURCE_FILTERS.find((s) => s.value === filters.orderSource)?.label ?? filters.orderSource;
    activeTags.push({
      key: 'source',
      label,
      clear: () => setFilters((prev) => ({ ...prev, orderSource: '' })),
    });
  }
  if (filters.tableId) {
    const label = tables.find((t) => t.id === filters.tableId)?.name ?? 'Meja';
    activeTags.push({
      key: 'table',
      label,
      clear: () => setFilters((prev) => ({ ...prev, tableId: '' })),
    });
  }

  const hasAdvanced = activeTags.length > 0;
  const filtered = !!search.trim() || (tab === 'active' && !!orderStatus) || hasAdvanced;

  return (
    <>
      <FlatList
        style={common.fill}
        data={rows ?? []}
        keyExtractor={(r) => r.id}
        contentContainerStyle={common.page}
        keyboardShouldPersistTaps="handled"
        refreshing={false}
        onRefresh={() => load(1)}
        onEndReached={loadMore}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <PageTitle title="Transaksi" />
            <Tabs
              items={[
                { value: 'active', label: 'Aktif' },
                { value: 'cancelled', label: 'Dibatalkan' },
              ]}
              selected={tab}
              onSelect={setTab}
            />
            <View style={styles.searchRow}>
              <View style={styles.searchWrap}>
                <SearchInput
                  label="Cari transaksi"
                  onChangeText={setSearch}
                  placeholder="Cari transaksi..."
                  value={search}
                />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={hasAdvanced ? `Filter transaksi (${activeTags.length} aktif)` : 'Filter transaksi'}
                onPress={() => setFilterOpen(true)}
                style={({ pressed }) => [
                  styles.filterBtn,
                  hasAdvanced && styles.filterBtnActive,
                  pressed && { opacity: 0.75 },
                ]}
              >
                <Icon name="sliders" size={16} color={hasAdvanced ? colors.primary600 : colors.muted} />
                {hasAdvanced && <View style={styles.filterDot} />}
              </Pressable>
            </View>
            {tab === 'active' && tracked && (
              <FilterChips items={ORDER_FILTERS} selected={orderStatus} onSelect={setOrderStatus} />
            )}
            {hasAdvanced && (
              <View style={styles.activeChipRow}>
                {activeTags.map((tag) => (
                  <Pressable
                    key={tag.key}
                    accessibilityRole="button"
                    accessibilityLabel={`Hapus filter ${tag.label}`}
                    onPress={tag.clear}
                    style={({ pressed }) => [styles.activeChip, pressed && { opacity: 0.75 }]}
                  >
                    <Text style={styles.activeChipText}>{tag.label}</Text>
                    <Icon name="times" size={10} color={colors.primary600} />
                  </Pressable>
                ))}
              </View>
            )}
            {!!actionError && <ErrorText assertive>{actionError}</ErrorText>}
            <LoadingOverlay visible={busy} />
            {!!error && <ErrorRetry message={error} onRetry={() => load(1)} />}
            {fetching === 1 && !!rows?.length && <Loading />}
          </View>
        }
        ListFooterComponent={fetching > 1 ? <Loading /> : undefined}
        ListEmptyComponent={
          error ? undefined : rows && !fetching ? (
            <EmptyState
              icon="list"
              title={
                filtered
                  ? 'Transaksi tidak ditemukan'
                  : tab === 'cancelled'
                    ? 'Belum ada transaksi dibatalkan'
                    : 'Belum ada transaksi'
              }
              description={
                filtered
                  ? 'Ubah pencarian atau filter.'
                  : tab === 'cancelled'
                    ? 'Transaksi yang dibatalkan akan tampil di sini.'
                    : 'Transaksi dari kasir akan tampil di sini.'
              }
            />
          ) : (
            <Loading />
          )
        }
        renderItem={({ item, index }) => <TransactionCard item={item} number={index + 1} busy={busy} onAdvance={advance} onPay={setPaying} />}
      />

      {paying && (
        <PayOrderSheet
          sale={paying}
          onClose={() => setPaying(null)}
          onSettled={(paid) => {
            if (paid) setPaying(null);
            load(1);
          }}
        />
      )}

      {filterOpen && (
        <TransactionFilterSheet
          value={filters}
          tables={tables}
          onApply={setFilters}
          onClose={() => setFilterOpen(false)}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  searchRow: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  searchWrap: { flex: 1 },
  filterBtn: {
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: common.input.borderRadius,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  filterBtnActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary50,
  },
  filterDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },

  activeChipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  activeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: radius.full,
    backgroundColor: colors.primary50,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  activeChipText: { fontSize: font.caption, fontWeight: '600', color: colors.primary600 },
});
