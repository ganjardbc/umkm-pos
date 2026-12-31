import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { showConfirm } from '../../../components/ConfirmDialog';
import { Icon } from '../../../components/Icon';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import { dateTime, rupiah } from '../../../helpers/format';
import { colors, font, radius, tags } from '../../../styles/theme';
import { canPay, nextStatus, orderStatusSeverity } from '../helpers/order';
import { SELL } from '../../cashier/services/rbac';
import { PRINT, UPDATE_STATUS } from '../services/rbac';
import { STATUS } from '../services/status-labels';
import { PAYMENT_LABELS, type Sale } from '../utils/receipt';
import { ReceiptActions } from './ReceiptActions';

export type TransactionRow = Sale & {
  is_cancelled?: boolean;
  is_offline?: boolean;
  order_status?: string;
  outlets?: { order_tracking_enabled?: boolean } | null;
  order_source?: string;
  customer_name_snapshot?: string | null;
  users?: { name?: string } | null;
  cashier?: { name?: string } | null;
};

export function TransactionCard({ item, busy, onAdvance, onPay }: {
  item: TransactionRow;
  number: number;
  busy: boolean;
  onAdvance: (id: string, status: string) => void;
  onPay: (item: TransactionRow) => void;
}) {
  const { session, outlet } = useAuth();
  const can = (code: string) => !!outlet?.permissions.includes(code);
  const next = nextStatus(item);
  const fromCatalog = item.order_source === 'customer_catalog';
  const code = `#${item.id.slice(0, 8).toUpperCase()}`;
  const customerOrCashier = item.customer_name_snapshot || item.users?.name || item.cashier?.name || '';
  const itemCount = item.transaction_items.reduce((sum, line) => sum + line.qty, 0);
  const statusLabel = item.is_cancelled ? 'Dibatalkan' : (STATUS[item.order_status ?? ''] ?? 'Selesai');
  const paymentLabel = PAYMENT_LABELS[item.payment_method] ?? item.payment_method ?? 'Belum dibayar';

  const showAdvance = !!next && can(UPDATE_STATUS);
  const showPay = canPay(item) && can(SELL);
  const showPrint = !!outlet && can(PRINT) && !item.is_cancelled && item.payment_method !== 'pending';

  const triggerAdvance = () => {
    if (!next) return;
    if (next.status === 'selesai') {
      showConfirm({
        title: 'Selesaikan Pesanan?',
        message: `Tandai pesanan ${code} sebagai selesai? Pastikan semua item sudah diterima pelanggan.`,
        confirmText: 'Selesaikan',
        onConfirm: () => onAdvance(item.id, next.status),
      });
    } else {
      onAdvance(item.id, next.status);
    }
  };

  return (
    <Card style={styles.card}>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push(`/transaction/${item.id}`)}
        style={({ pressed }) => [styles.body, pressed && { opacity: 0.75 }]}
      >
        {/* Top: Code / Customer + Status Badge */}
        <View style={styles.topRow}>
          <View style={styles.identity}>
            <View style={styles.codeRow}>
              <Text style={styles.code}>{code}</Text>
              {fromCatalog && <Tag label="QR Menu" severity="info" />}
              {item.is_offline && <Tag label="Offline" severity="secondary" />}
            </View>
            {!!customerOrCashier && (
              <Text numberOfLines={1} style={styles.customer}>{customerOrCashier}</Text>
            )}
          </View>
          <Tag label={statusLabel} severity={orderStatusSeverity(item)} />
        </View>

        {/* Meta strip */}
        <Text style={styles.meta} numberOfLines={1}>
          {dateTime(item.created_at)} · {itemCount} item · {paymentLabel}
        </Text>

        {/* Total row */}
        <View style={styles.totalRow}>
          <Text style={[styles.total, item.is_cancelled && styles.totalCancelled]}>
            {rupiah(item.total_amount)}
          </Text>
          {item.payment_method === 'pending' && !item.is_cancelled ? (
            <View style={styles.unpaidPill}>
              <Text style={styles.unpaidText}>Belum dibayar</Text>
            </View>
          ) : (
            <Icon name="chevronRight" size={12} color={colors.faint} />
          )}
        </View>
      </Pressable>

      {/* Only show relevant active actions — no disabled buttons on completed/cancelled orders */}
      {(showAdvance || showPay || showPrint) && (
        <View style={styles.actionRow}>
          {showAdvance && (
            <Button
              title={next.label}
              disabled={busy}
              onPress={triggerAdvance}
              style={styles.flexBtn}
            />
          )}
          {showPay && (
            <Button
              title="Bayar"
              icon="wallet"
              variant={showAdvance ? 'outline' : undefined}
              disabled={busy}
              onPress={() => onPay(item)}
              style={styles.flexBtn}
            />
          )}
          {showPrint && (
            <View style={styles.flexBtn}>
              <ReceiptActions
                printOnly
                disabled={busy}
                sale={item}
                header={{ outlet: outlet.name, cashier: item.cashier?.name ?? session?.userName ?? '-' }}
              />
            </View>
          )}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 14, paddingHorizontal: 14, gap: 12 },
  body: { gap: 8 },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  identity: { flex: 1, gap: 2 },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  code: { fontSize: font.body, fontWeight: '700', color: colors.text },
  customer: { fontSize: font.label, color: colors.muted },
  meta: { fontSize: font.caption, color: colors.muted },

  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  total: { fontSize: font.lead, fontWeight: '800', color: colors.text },
  totalCancelled: { color: colors.muted, textDecorationLine: 'line-through' },
  unpaidPill: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: radius.full,
    backgroundColor: tags.warn.bg,
  },
  unpaidText: { fontSize: 11, fontWeight: '700', color: tags.warn.fg },

  actionRow: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  flexBtn: { flex: 1 },
});
