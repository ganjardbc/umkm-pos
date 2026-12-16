import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, View } from 'react-native';

import { useAuth } from '../../../helpers/auth';
import { EmptyText } from '../../../components/EmptyText';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { PageTitle } from '../../../components/PageTitle';
import { common } from '../../../styles/common';
import { TransactionCard, type TransactionRow } from '../components/TransactionCard';

// shortcut: latest 20, read only. Paging, detail, reprint and cancel are stage 4.
export default function Transactions() {
  const { outlet, request } = useAuth();
  const [rows, setRows] = useState<TransactionRow[] | null>(null);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    request<{ data: TransactionRow[] }>(`/transactions?outlet_id=${outlet?.id}&limit=20`)
      .then(({ data }) => setRows(data))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  };

  useFocusEffect(
    useCallback(() => {
      setRows(null);
      load();
    }, [outlet?.id]),
  );

  return (
    <FlatList
      style={common.fill}
      data={rows ?? []}
      keyExtractor={(r) => r.id}
      contentContainerStyle={common.page}
      ListHeaderComponent={
        <View style={{ gap: 12 }}>
          <PageTitle title="Transaksi" />
          {!!error && <ErrorRetry message={error} onRetry={load} />}
        </View>
      }
      ListEmptyComponent={error ? undefined : <EmptyText>{rows ? 'Belum ada transaksi.' : 'Memuat...'}</EmptyText>}
      renderItem={({ item, index }) => <TransactionCard item={item} number={index + 1} />}
    />
  );
}
