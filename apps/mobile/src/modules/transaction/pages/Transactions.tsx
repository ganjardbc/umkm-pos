import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Text, View } from 'react-native';

import { useAuth } from '../../../helpers/auth';
import { rupiah } from '../../cashier/helpers/cart';
import { PAYMENT_LABELS, type Sale } from '../utils/receipt';
import { colors } from '../../../styles/theme';
import { Button } from '../../../components/Button';
import { common } from '../../../styles/common';
import { Tag } from '../../../components/Tag';
import { STATUS } from '../services/status-labels';

type Row = Sale & {
  is_cancelled?: boolean;
  is_offline?: boolean;
  order_status?: string;
  order_source?: string;
  cashier?: { name?: string } | null;
};


// shortcut: latest 20, read only. Paging, detail, reprint and cancel are stage 4.
export default function Transactions() {
  const { outlet, request } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    request<{ data: Row[] }>(`/transactions?outlet_id=${outlet?.id}&limit=20`)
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
    <View style={common.appScreen}>
      {!!error && (
        <View>
          <Text style={common.error}>{error}</Text>
          <Button title="Coba Lagi" variant="text" onPress={load} />
        </View>
      )}
      <FlatList
        data={rows ?? []}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ gap: 12, padding: 4 }}
        ListEmptyComponent={
          error ? undefined : <Text style={[common.muted, { textAlign: 'center' }]}>{rows ? 'Belum ada transaksi.' : 'Memuat...'}</Text>
        }
        renderItem={({ item, index }) => (
          <View style={[common.card, common.productCard]}>
            <View style={common.between}>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={common.productName}>{item.cashier?.name ?? '-'}</Text>
                <Text style={common.muted}>#{index + 1}</Text>
              </View>
              <Tag label={item.is_cancelled ? 'Batal' : 'Aktif'} severity={item.is_cancelled ? 'danger' : 'info'} />
              <Tag label={STATUS[item.order_status ?? ''] ?? item.order_status ?? '-'} severity="warn" />
            </View>
            {[
              ['Sumber', (item.order_source ?? '-').toUpperCase()],
              ['Mode', item.is_offline ? 'Offline' : 'Online'],
              ['Pembayaran', PAYMENT_LABELS[item.payment_method] ?? item.payment_method ?? 'Pending'],
              ['Item', `${item.transaction_items.reduce((sum, i) => sum + i.qty, 0)}x`],
              ['Tanggal', new Date(item.created_at).toLocaleString('id-ID')],
            ].map(([label, value]) => (
              <View key={label} style={common.between}>
                <Text style={common.muted}>{label}</Text>
                <Text style={common.switcherName}>{value}</Text>
              </View>
            ))}
            <View style={[common.between, { borderTopWidth: 1, borderColor: colors.divider, paddingTop: 12 }]}>
              <Text style={common.muted}>Total</Text>
              <Text style={common.price}>{rupiah(item.total_amount)}</Text>
            </View>
          </View>
        )}
      />
    </View>
  );
}
