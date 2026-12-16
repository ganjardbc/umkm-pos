import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';

import { FilterChips } from '../../../components/FilterChips';
import { Icon } from '../../../components/Icon';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { PickerModal } from '../../../components/PickerModal';
import { Loading } from '../../../components/Loading';
import { useAuth } from '../../../helpers/auth';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { PageTitle } from '../../../components/PageTitle';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';
import { TransactionCard, type TransactionRow } from '../components/TransactionCard';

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
  const [rows, setRows] = useState<TransactionRow[] | null>(null);
  const [error, setError] = useState('');
  // Page being fetched; 0 when idle.
  const [fetching, setFetching] = useState(0);
  const [search, setSearch] = useState('');
  const [cancelled, setCancelled] = useState('all');
  const [orderStatus, setOrderStatus] = useState('');
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const paging = useRef({ page: 1, more: false, request: 0 });

  const load = async (page: number) => {
    const id = ++paging.current.request;
    paging.current.more = false;
    setError('');
    setFetching(page);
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
    try {
      const { data } = await request<{ data: TransactionRow[] }>(`/transactions?${query}`);
      if (id !== paging.current.request) return;
      paging.current = { page, more: data.length === PAGE_SIZE, request: id };
      setRows((list) => (page === 1 ? data : [...(list ?? []), ...data]));
    } catch (e) {
      if (id !== paging.current.request) return;
      // Keep paging from where it was, so scrolling again retries.
      paging.current.more = page > 1;
      setError(e instanceof Error ? e.message : String(e));
    }
    if (id === paging.current.request) setFetching(0);
  };

  useFocusEffect(
    useCallback(() => {
      // Drops an answer still on its way for the previous filter.
      paging.current.request++;
      paging.current.more = false;
      setRows(null);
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
  const cancelLabel = CANCEL_FILTERS.find((f) => f.id === cancelled)?.label;

  return (
    <FlatList
      style={common.fill}
      data={rows ?? []}
      keyExtractor={(r) => r.id}
      contentContainerStyle={common.page}
      keyboardShouldPersistTaps="handled"
      refreshing={false}
      onRefresh={() => load(1)}
      onEndReached={() => paging.current.more && load(paging.current.page + 1)}
      ListHeaderComponent={
        <View style={{ gap: 12 }}>
          <PageTitle title="Transaksi" />
          <TextInput
            accessibilityLabel="Cari transaksi"
            onChangeText={setSearch}
            placeholder="Cari transaksi..."
            style={[common.input, { backgroundColor: colors.white }]}
            value={search}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Filter status: ${cancelLabel}`}
            onPress={() => setPicking(true)}
            style={[common.input, common.between, { backgroundColor: colors.white }]}
          >
            <Text style={common.message}>{cancelLabel}</Text>
            <Icon name="chevronDown" size={12} color={colors.muted} />
          </Pressable>
          <FilterChips items={ORDER_FILTERS} selected={orderStatus} onSelect={setOrderStatus} />
          {!!actionError && <Text accessibilityLiveRegion="assertive" style={common.error}>{actionError}</Text>}
          <LoadingOverlay visible={busy} />
          {picking && (
            <PickerModal
              title="Status"
              items={CANCEL_FILTERS}
              selected={cancelled}
              confirmTitle="Terapkan"
              onClose={() => setPicking(false)}
              onPick={(id) => {
                setCancelled(id);
                setPicking(false);
              }}
            />
          )}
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
