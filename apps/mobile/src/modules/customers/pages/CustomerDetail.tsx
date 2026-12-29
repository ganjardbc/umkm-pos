import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorText } from '../../../components/ErrorText';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { Tag } from '../../../components/Tag';
import { dateTime, rupiah } from '../../../helpers/format';
import { useDelete } from '../../../helpers/useDelete';
import { CUSTOMER_DELETE, CUSTOMER_UPDATE } from '../../transaction/services/rbac';
import { PAYMENT_LABELS } from '../../transaction/utils/receipt';
import { CustomerFormSheet } from '../components/CustomerFormSheet';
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
  id: string;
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

export default function CustomerDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { outlet, request } = useAuth();
  const [customer, setCustomer] = useState<Detail | null>(null);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    request<Detail>(`/customers/${id}`)
      .then(setCustomer)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  };

  useFocusEffect(useCallback(load, [id]));

  const [editing, setEditing] = useState(false);
  const { remove, deleting, error: deleteError } = useDelete(router.back);
  const can = (code: string) => !!outlet?.permissions.includes(code);

  return (
    <Screen
      title={customer?.name ?? 'Pelanggan'}
      footer={customer && can(CUSTOMER_UPDATE) ? <Button title="Ubah Pelanggan" onPress={() => setEditing(true)} /> : undefined}
    >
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
          {can(CUSTOMER_DELETE) && (
            <Button title="Hapus" variant="danger" disabled={deleting} onPress={() => remove(`/customers/${id}`, 'Hapus Pelanggan?', `${customer.name}. Transaksinya tetap ada, tanpa tautan ke pelanggan.`)} />
          )}
          {!!deleteError && <ErrorText>{deleteError}</ErrorText>}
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
      {editing && customer && (
        <CustomerFormSheet
          customer={customer}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            load();
          }}
        />
      )}
      <LoadingOverlay visible={deleting} label="Menghapus..." />
    </Screen>
  );
}
