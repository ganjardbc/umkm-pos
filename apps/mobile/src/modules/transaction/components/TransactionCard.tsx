import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { InfoRow } from '../../../components/InfoRow';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';
import { rupiah } from '../../cashier/helpers/cart';
import { nextStatus } from '../helpers/order';
import { PRINT, UPDATE_STATUS } from '../services/rbac';
import { STATUS } from '../services/status-labels';
import { PAYMENT_LABELS, type Sale } from '../utils/receipt';
import { ReceiptActions } from './ReceiptActions';

export type TransactionRow = Sale & {
  is_cancelled?: boolean;
  is_offline?: boolean;
  order_status?: string;
  order_source?: string;
  customer_name_snapshot?: string | null;
  users?: { name?: string } | null;
  cashier?: { name?: string } | null;
};

// Mirrors the card of the web's /transaction, actions included.
export function TransactionCard({ item, number, busy, onAdvance }: {
  item: TransactionRow;
  number: number;
  busy: boolean;
  onAdvance: (id: string, status: string) => void;
}) {
  const { session, outlet } = useAuth();
  const can = (code: string) => !!outlet?.permissions.includes(code);
  const next = nextStatus(item);
  const fromCatalog = item.order_source === 'customer_catalog';

  return (
    <Card>
      <Pressable accessibilityRole="button" onPress={() => router.push(`/transaction/${item.id}`)} style={{ gap: 8 }}>
        <View style={common.between}>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={common.productName}>{item.customer_name_snapshot || item.users?.name || '-'}</Text>
            <Text style={common.muted}>#{number}</Text>
          </View>
          <Tag label={item.is_cancelled ? 'Dibatalkan' : 'Aktif'} severity={item.is_cancelled ? 'danger' : 'info'} />
          <Tag label={STATUS[item.order_status ?? ''] ?? item.order_status ?? '-'} severity="warn" />
        </View>
        <View style={[common.divided, { gap: 8 }]}>
          <View style={common.between}>
            <Text style={common.muted}>Sumber</Text>
            <Tag label={fromCatalog ? 'CC' : 'POS'} severity={fromCatalog ? 'warn' : 'info'} />
          </View>
          <View style={common.between}>
            <Text style={common.muted}>Mode</Text>
            <Tag label={item.is_offline ? 'Offline' : 'Online'} severity={item.is_offline ? 'danger' : 'success'} />
          </View>
          <InfoRow label="Pembayaran" value={PAYMENT_LABELS[item.payment_method] ?? item.payment_method ?? 'Pending'} />
          <InfoRow label="Item" value={`${item.transaction_items.length}x`} />
          <InfoRow label="Tanggal" value={new Date(item.created_at).toLocaleString('id-ID')} />
        </View>
        <View style={common.divided}>
          <InfoRow label="Total" value={rupiah(item.total_amount)} valueStyle={common.price} />
        </View>
      </Pressable>
      {/* Two equal columns, both always there; what does not apply is disabled. */}
      <View style={[common.divided, { flexDirection: 'row', alignItems: 'flex-end', gap: 8 }]}>
        <View style={{ flex: 1 }}>
          <Button
            title={next?.label ?? STATUS[item.order_status ?? ''] ?? 'Proses'}
            variant="outline"
            disabled={busy || !next || !can(UPDATE_STATUS)}
            onPress={() => next && onAdvance(item.id, next.status)}
          />
        </View>
        {outlet && can(PRINT) && (
          <View style={{ flex: 1 }}>
            <ReceiptActions
              printOnly
              disabled={item.is_cancelled || item.payment_method === 'pending'}
              sale={item}
              header={{ outlet: outlet.name, cashier: item.cashier?.name ?? session?.userName ?? '-' }}
            />
          </View>
        )}
      </View>
    </Card>
  );
}
