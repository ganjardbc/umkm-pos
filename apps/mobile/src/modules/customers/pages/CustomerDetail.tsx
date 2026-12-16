import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';

import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { InfoRow } from '../../../components/InfoRow';
import { Screen } from '../../../components/Screen';
import { Tag } from '../../../components/Tag';
import { Loading } from '../../../components/Loading';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';
import { rupiah } from '../../cashier/helpers/cart';
import { PAYMENT_LABELS } from '../../transaction/utils/receipt';

type Detail = {
  name: string;
  phone?: string | null;
  note?: string | null;
  stats: { transaction_count: number; total_spent: string | number; last_visit?: string | null };
  recent_transactions: {
    id: string;
    created_at: string;
    total_amount: string | number;
    payment_method?: string | null;
    is_cancelled?: boolean;
    outlets?: { name: string } | null;
  }[];
};

const dateTime = (value: string) => new Date(value).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });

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
              <InfoRow label="Total belanja" value={rupiah(customer.stats.total_spent)} valueStyle={common.price} />
              <InfoRow label="Kunjungan terakhir" value={customer.stats.last_visit ? dateTime(customer.stats.last_visit) : '-'} />
            </View>
          </Card>
          <Text accessibilityRole="header" style={common.bold}>Riwayat terakhir</Text>
          {!customer.recent_transactions.length && <EmptyState icon="list" title="Belum ada transaksi" description="Belanja pelanggan ini akan tampil di sini." />}
          {customer.recent_transactions.map((sale) => (
            <Card key={sale.id}>
              <View style={common.between}>
                <Text style={[common.productName, { flex: 1 }]}>{dateTime(sale.created_at)}</Text>
                {sale.is_cancelled && <Tag label="Batal" severity="danger" />}
              </View>
              <InfoRow label="Outlet" value={sale.outlets?.name ?? '-'} />
              <InfoRow label="Pembayaran" value={sale.payment_method ? (PAYMENT_LABELS[sale.payment_method] ?? sale.payment_method) : 'Pending'} />
              <InfoRow label="Total" value={rupiah(sale.total_amount)} valueStyle={common.price} />
            </Card>
          ))}
        </>
      )}
    </Screen>
  );
}
