import { useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';

import { dateTime } from '../../../helpers/format';
import { Card } from '../../../components/Card';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { InfoRow } from '../../../components/InfoRow';
import { Screen } from '../../../components/Screen';
import { Loading } from '../../../components/Loading';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';
import { useFocusEffect } from '../../../helpers/useFocusEffect';

type Detail = {
  name: string;
  phone?: string | null;
  note?: string | null;
  stats: { transaction_count: number; last_visit?: string | null };
};

export default function CustomerDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { request } = useAuth();
  const [customer, setCustomer] = useState<Detail | null>(null);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    request<Detail>(`/customers/${id}`)
      .then(setCustomer)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  };

  useFocusEffect(useCallback(load, [id]));

  return (
    <Screen title={customer?.name ?? 'Pelanggan'}>
      {!!error && <ErrorRetry message={`Gagal memuat pelanggan. ${error}`} onRetry={load} />}
      {!customer && !error && <Loading />}
      {customer && (
        <>
          <Card>
            <InfoRow label="Telepon" value={customer.phone || '-'} />
            {!!customer.note && <Text style={common.message}>{customer.note}</Text>}
            <View style={common.divided}>
              <InfoRow label="Jumlah transaksi" value={String(customer.stats.transaction_count)} />
              <InfoRow label="Kunjungan terakhir" value={customer.stats.last_visit ? dateTime(customer.stats.last_visit) : '-'} />
            </View>
          </Card>
        </>
      )}
    </Screen>
  );
}
