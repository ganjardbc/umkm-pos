import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Card } from '../../../components/Card';
import { InfoRow } from '../../../components/InfoRow';
import { Tag } from '../../../components/Tag';
import { common } from '../../../styles/common';
import { rupiah } from '../../cashier/helpers/cart';
import { STATUS } from '../services/status-labels';
import { PAYMENT_LABELS, type Sale } from '../utils/receipt';

export type TransactionRow = Sale & {
  is_cancelled?: boolean;
  is_offline?: boolean;
  order_status?: string;
  order_source?: string;
  cashier?: { name?: string } | null;
};

export function TransactionCard({ item, number }: { item: TransactionRow; number: number }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(`/transaction/${item.id}`)}>
    <Card>
      <View style={common.between}>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={common.productName}>{item.cashier?.name ?? '-'}</Text>
          <Text style={common.muted}>#{number}</Text>
        </View>
        <Tag label={item.is_cancelled ? 'Batal' : 'Aktif'} severity={item.is_cancelled ? 'danger' : 'info'} />
        <Tag label={STATUS[item.order_status ?? ''] ?? item.order_status ?? '-'} severity="warn" />
      </View>
      <InfoRow label="Sumber" value={(item.order_source ?? '-').toUpperCase()} />
      <InfoRow label="Mode" value={item.is_offline ? 'Offline' : 'Online'} />
      <InfoRow label="Pembayaran" value={PAYMENT_LABELS[item.payment_method] ?? item.payment_method ?? 'Pending'} />
      <InfoRow label="Item" value={`${item.transaction_items.reduce((sum, i) => sum + i.qty, 0)}x`} />
      <InfoRow label="Tanggal" value={new Date(item.created_at).toLocaleString('id-ID')} />
      <View style={common.divided}>
        <InfoRow label="Total" value={rupiah(item.total_amount)} valueStyle={common.price} />
      </View>
    </Card>
    </Pressable>
  );
}
