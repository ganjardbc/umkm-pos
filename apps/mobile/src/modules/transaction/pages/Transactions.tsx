import { useCallback, useState } from 'react';
import { FlatList, View } from 'react-native';

import { usePaginatedList } from '../../../helpers/usePaginatedList';
import { ErrorText } from '../../../components/ErrorText';
import { SearchInput } from '../../../components/SearchInput';
import { FilterChips } from '../../../components/FilterChips';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { SelectField } from '../../../components/SelectField';
import { Loading } from '../../../components/Loading';
import { useAuth } from '../../../helpers/auth';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { PageTitle } from '../../../components/PageTitle';
import { common } from '../../../styles/common';
import { TransactionCard, type TransactionRow } from '../components/TransactionCard';
import { useFocusEffect } from '../../../helpers/useFocusEffect';

const PAGE_SIZE = 20;

// Same options as the web's /transaction.
const CANCEL_FILTERS = [
  { id: 'all', label: 'Semua Status' },
  { id: 'false', label: 'Aktif' },
  { id: 'true', label: 'Dibatalkan' },
];
const ORDER_FILTERS = [
  { value: '', label: 'Semua Pesanan' },
  { value: 'menunggu_konfirmasi', label: 'Menunggu' },
  { value: 'diterima', label: 'Diterima' },
  { value: 'diproses', label: 'Diproses' },
  { value: 'sampai', label: 'Sampai' },
  { value: 'selesai', label: 'Selesai' },
];

export default function Transactions() {
  const { outlet, request } = useAuth();
  const [search, setSearch] = useState('');
  const [cancelled, setCancelled] = useState('all');
  const [orderStatus, setOrderStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  const { rows, error, fetching, load, loadMore, reset } = usePaginatedList<TransactionRow>(async (page) => {
    const query = [
      `outlet_id=${outlet?.id}`,
      `page=${page}`,
      `limit=${PAGE_SIZE}`,
      cancelled !== 'all' && `is_cancelled=${cancelled}`,
      orderStatus && `order_status=${orderStatus}`,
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
    }, [outlet?.id, search, cancelled, orderStatus]),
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

  const filtered = !!search.trim() || cancelled !== 'all' || !!orderStatus;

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
          <SearchInput
            label="Cari transaksi"
            onChangeText={setSearch}
            placeholder="Cari transaksi..."
            value={search}
          />
          <SelectField title="Status" hideLabel items={CANCEL_FILTERS} value={cancelled} onChange={setCancelled} />
          <FilterChips items={ORDER_FILTERS} selected={orderStatus} onSelect={setOrderStatus} />
          {!!actionError && <ErrorText assertive>{actionError}</ErrorText>}
          <LoadingOverlay visible={busy} />
          {!!error && <ErrorRetry message={error} onRetry={() => load(1)} />}
          {fetching === 1 && !!rows?.length && <Loading />}
        </View>
      }
      ListFooterComponent={fetching > 1 ? <Loading /> : undefined}
      ListEmptyComponent={error ? undefined : rows && !fetching ? <EmptyState icon="list" title={filtered ? 'Transaksi tidak ditemukan' : 'Belum ada transaksi'} description={filtered ? 'Ubah pencarian atau filter.' : 'Transaksi dari kasir akan tampil di sini.'} /> : <Loading />}
      renderItem={({ item, index }) => <TransactionCard item={item} number={index + 1} busy={busy} onAdvance={advance} />}
    />
  );
}
