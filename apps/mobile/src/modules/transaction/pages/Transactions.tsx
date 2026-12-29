import { useCallback, useState } from 'react';
import { FlatList, View } from 'react-native';

import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { FilterChips } from '../../../components/FilterChips';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { PageTitle } from '../../../components/PageTitle';
import { SearchInput } from '../../../components/SearchInput';
import { Tabs } from '../../../components/Tabs';
import { useAuth } from '../../../helpers/auth';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { usePaginatedList } from '../../../helpers/usePaginatedList';
import { common } from '../../../styles/common';
import { TransactionCard, type TransactionRow } from '../components/TransactionCard';

const PAGE_SIZE = 20;

type Tab = 'active' | 'cancelled';

const ORDER_FILTERS = [
  { value: '', label: 'Semua' },
  { value: 'menunggu_konfirmasi', label: 'Menunggu' },
  { value: 'diterima,diproses,sampai', label: 'Berjalan' },
  { value: 'selesai', label: 'Selesai' },
];

export default function Transactions() {
  const { outlet, request } = useAuth();
  const [tab, setTab] = useState<Tab>('active');
  const [search, setSearch] = useState('');
  const [orderStatus, setOrderStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const { rows, error, fetching, load, loadMore, reset } = usePaginatedList<TransactionRow>(async (page) => {
    const query = [
      `outlet_id=${outlet?.id}`,
      `page=${page}`,
      `limit=${PAGE_SIZE}`,
      `is_cancelled=${tab === 'cancelled'}`,
      tab === 'active' && orderStatus && `order_status=${encodeURIComponent(orderStatus)}`,
      search.trim() && `search=${encodeURIComponent(search.trim())}`,
    ]
      .filter(Boolean)
      .join('&');
    const { data } = await request<{ data: TransactionRow[] }>(`/transactions?${query}`);
    return { rows: data, more: data.length === PAGE_SIZE };
  });

  useFocusEffect(
    useCallback(() => {
      reset();
      setActionError('');
      const timer = setTimeout(() => load(1), 300);
      return () => clearTimeout(timer);
    }, [outlet?.id, tab, search, orderStatus]),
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

  const filtered = !!search.trim() || (tab === 'active' && !!orderStatus);

  return (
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
          <SearchInput
            label="Cari transaksi"
            onChangeText={setSearch}
            placeholder="Cari transaksi..."
            value={search}
          />
          {tab === 'active' && (
            <FilterChips items={ORDER_FILTERS} selected={orderStatus} onSelect={setOrderStatus} />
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
      renderItem={({ item, index }) => <TransactionCard item={item} number={index + 1} busy={busy} onAdvance={advance} />}
    />
  );
}
