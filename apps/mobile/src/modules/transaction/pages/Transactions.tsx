import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { FlatList, View } from 'react-native';

import { Loading } from '../../../components/Loading';
import { useAuth } from '../../../helpers/auth';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { PageTitle } from '../../../components/PageTitle';
import { common } from '../../../styles/common';
import { TransactionCard, type TransactionRow } from '../components/TransactionCard';

const PAGE_SIZE = 20;

export default function Transactions() {
  const { outlet, request } = useAuth();
  const [rows, setRows] = useState<TransactionRow[] | null>(null);
  const [error, setError] = useState('');
  // Page being fetched; 0 when idle.
  const [fetching, setFetching] = useState(0);
  const paging = useRef({ page: 1, more: false, request: 0 });

  const load = async (page: number) => {
    const id = ++paging.current.request;
    paging.current.more = false;
    setError('');
    setFetching(page);
    try {
      const { data } = await request<{ data: TransactionRow[] }>(`/transactions?outlet_id=${outlet?.id}&page=${page}&limit=${PAGE_SIZE}`);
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
      setRows(null);
      load(1);
    }, [outlet?.id]),
  );

  return (
    <FlatList
      style={common.fill}
      data={rows ?? []}
      keyExtractor={(r) => r.id}
      contentContainerStyle={common.page}
      refreshing={false}
      onRefresh={() => load(1)}
      onEndReached={() => paging.current.more && load(paging.current.page + 1)}
      ListHeaderComponent={
        <View style={{ gap: 12 }}>
          <PageTitle title="Transaksi" />
          {!!error && <ErrorRetry message={error} onRetry={() => load(1)} />}
          {fetching === 1 && !!rows?.length && <Loading />}
        </View>
      }
      ListFooterComponent={fetching > 1 ? <Loading /> : undefined}
      ListEmptyComponent={error ? undefined : rows && !fetching ? <EmptyState icon="list" title="Belum ada transaksi" description="Transaksi dari kasir akan tampil di sini." /> : <Loading />}
      renderItem={({ item, index }) => <TransactionCard item={item} number={index + 1} />}
    />
  );
}
