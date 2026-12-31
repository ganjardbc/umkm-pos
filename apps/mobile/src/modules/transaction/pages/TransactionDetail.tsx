import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AlertInfo } from '../../../components/AlertInfo';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { showAlert, showConfirm } from '../../../components/ConfirmDialog';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { Icon, type IconName } from '../../../components/Icon';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { Screen } from '../../../components/Screen';
import { Sheet } from '../../../components/Sheet';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import { dateTime, money, rupiah } from '../../../helpers/format';
import { toNumber } from '../../../helpers/number';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { colors, font, radius, tags } from '../../../styles/theme';
import { PaymentForm } from '../../cashier/components/PaymentForm';
import { type PaymentMethod } from '../../cashier/helpers/cart';
import { SELL } from '../../cashier/services/rbac';
import { useCart } from '../../cashier/stores/cart-context';
import { DrawerSelect } from '../../cash-session/components/DrawerSelect';
import { useDrawer } from '../../cash-session/hooks/useDrawer';
import { CancelForm } from '../components/CancelForm';
import { OrderStatusStepper } from '../components/OrderStatusStepper';
import { ReceiptActions } from '../components/ReceiptActions';
import { canAddItems, canPay, isTracked, nextStatus, orderStatusSeverity } from '../helpers/order';
import { CANCEL, PRINT, UPDATE_STATUS } from '../services/rbac';
import { STATUS } from '../services/status-labels';
import { PAYMENT_LABELS, type Sale } from '../utils/receipt';

type Detail = Sale & {
  outlet_id: string;
  is_cancelled?: boolean;
  cancel_reason?: string | null;
  order_status?: string;
  outlets?: { order_tracking_enabled?: boolean } | null;
  cashier?: { name?: string } | null;
  store_tables?: { name: string } | null;
  customer_name_snapshot?: string | null;
};

function DetailRow({ icon, label, value, bordered }: { icon: IconName; label: string; value: string; bordered?: boolean }) {
  return (
    <View style={[styles.detailRow, bordered && styles.detailRowBorder]}>
      <View style={styles.detailIcon}>
        <Icon name={icon} size={14} color={colors.muted} />
      </View>
      <View style={styles.detailBody}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue}>{value}</Text>
      </View>
    </View>
  );
}

export default function TransactionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, outlet, request } = useAuth();
  const { lines, pending, addTo, setAddTo } = useCart();
  const { drawer, error: drawerError, choose } = useDrawer();
  const [sale, setSale] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState<'pay' | 'cancel' | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [cash, setCash] = useState('');
  const [isOffline, setIsOffline] = useState(true);
  const can = (code: string) => !!outlet?.permissions.includes(code);

  const load = async () => {
    setError('');
    try {
      setSale(await request<Detail>(`/transactions/${id}`));
    } catch (e) {
      setSale(null);
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, [id]),
  );

  // Pay and cancel are not safe to repeat: whatever happened, show what the server holds now.
  const act = async (send: () => Promise<unknown>) => {
    setBusy(true);
    setActionError('');
    try {
      await send();
      setPanel(null);
    } catch (e) {
      setActionError(`${e instanceof Error ? e.message : e} Status di layar ini sudah dimuat ulang.`);
    }
    await load();
    setBusy(false);
  };

  if (error) {
    return (
      <Screen title="Detail Transaksi">
        <ErrorRetry message={error} onRetry={load} />
      </Screen>
    );
  }
  if (!sale) return <Screen title="Detail Transaksi"><Loading /></Screen>;
  // Another outlet's order would be acted on with this outlet's permissions.
  if (sale.outlet_id !== outlet?.id) {
    return (
      <Screen title="Detail Transaksi">
        <EmptyState icon="list" title="Transaksi milik outlet lain" description="Ganti outlet untuk membukanya." />
      </Screen>
    );
  }

  const code = `#${sale.id.slice(0, 8).toUpperCase()}`;
  const total = Number(sale.total_amount ?? 0);
  const discount = Number(sale.discount_amount ?? 0);
  const subtotal = total + discount;
  const itemCount = sale.transaction_items.reduce((sum, item) => sum + item.qty, 0);
  const next = nextStatus(sale);
  const header = { outlet: outlet.name, cashier: sale.cashier?.name ?? session?.userName ?? '-' };
  const paymentLabel = PAYMENT_LABELS[sale.payment_method] ?? sale.payment_method;
  const statusLabel = sale.is_cancelled ? 'Dibatalkan' : (STATUS[sale.order_status ?? ''] ?? 'Selesai');
  const isPendingPay = canPay(sale) && can(SELL);
  const allowAdd = canAddItems(sale) && can(SELL);
  const allowAdvance = !!next && can(UPDATE_STATUS);
  const allowPrint = !sale.is_cancelled && can(PRINT);

  const accentColor = sale.is_cancelled
    ? colors.danger
    : sale.payment_method === 'pending'
      ? tags.warn.fg
      : colors.success;

  const payNow = () =>
    act(async () => {
      const received = toNumber(cash);
      await request(`/transactions/${sale.id}/pay`, {
        method: 'PATCH',
        body: {
          payment_method: method,
          is_offline: isOffline,
          // The API picks the open session; with several drawers it needs to know which.
          ...(drawer?.drawerId && { cash_wallet_id: drawer.drawerId }),
          ...(method === 'cash' && { cash_received: received, change_amount: money(received - total) }),
        },
      });
    });

  const advance = () => {
    if (!next) return;
    const run = () => act(() => request(`/transactions/${sale.id}/status`, { method: 'PATCH', body: { order_status: next.status } }));
    if (next.status === 'selesai') {
      showConfirm({
        title: 'Selesaikan Pesanan?',
        message: `Tandai pesanan ${code} sebagai selesai? Pastikan semua item sudah diterima pelanggan.`,
        confirmText: 'Selesaikan',
        onConfirm: run,
      });
    } else {
      run();
    }
  };

  const addItems = () => {
    if (pending || (lines.length && addTo?.id !== sale.id)) {
      return showAlert({
        title: 'Keranjang belum kosong',
        message: 'Selesaikan atau kosongkan keranjang dulu.',
        tone: 'warn',
      });
    }
    setAddTo({ id: sale.id, label: code, count: sale.transaction_items.length });
    router.dismissTo('/cashier');
  };

  // Consistent sticky footer: Pay when unpaid, Print/Share receipt when paid.
  const footer = isPendingPay ? (
    <View style={styles.footerRow}>
      {allowAdd && (
        <Button title="Tambah Item" variant="outline" disabled={busy} onPress={addItems} style={styles.flexBtn} />
      )}
      <Button
        title="Bayar Sekarang"
        disabled={busy}
        onPress={() => {
          setCash('');
          // Paying overwrites the mark, so start from what the order already has.
          setIsOffline(!!sale.is_offline);
          setPanel('pay');
        }}
        style={styles.flexBtn}
      />
    </View>
  ) : allowPrint ? (
    <ReceiptActions sale={sale} header={header} disabled={busy} />
  ) : undefined;

  const infoRows: { icon: IconName; label: string; value: string }[] = [
    { icon: 'user', label: 'Kasir', value: sale.cashier?.name ?? '-' },
    { icon: 'wallet', label: 'Metode Pembayaran', value: paymentLabel },
    { icon: 'globe', label: 'Mode Pesanan', value: sale.is_offline ? 'Offline' : 'Online' },
    ...(sale.store_tables ? [{ icon: 'shop' as IconName, label: 'Meja', value: sale.store_tables.name }] : []),
    ...(sale.customer_name_snapshot ? [{ icon: 'users' as IconName, label: 'Pelanggan', value: sale.customer_name_snapshot }] : []),
  ];

  return (
    <>
      <Screen footer={footer}>
        <LoadingOverlay visible={busy} />

        {/* Cardless Identity Hero */}
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <Text accessibilityRole="header" style={styles.code}>{code}</Text>
            <View style={styles.badgeRow}>
              <Tag label={statusLabel} severity={orderStatusSeverity(sale)} />
              <Tag label={paymentLabel} severity={sale.payment_method === 'pending' ? 'warn' : 'secondary'} />
            </View>
          </View>
          <Text style={styles.timestamp}>{dateTime(sale.created_at)}</Text>
        </View>

        {/* Total Amount Highlight Card */}
        <View style={[styles.totalCard, { borderLeftColor: accentColor }]}>
          <View style={styles.totalTop}>
            <Text style={styles.totalCaption}>Total Transaksi</Text>
            <Text style={styles.itemCountPill}>{itemCount} item</Text>
          </View>
          <Text adjustsFontSizeToFit numberOfLines={1} style={styles.totalAmount}>
            {rupiah(total)}
          </Text>
          {sale.payment_method === 'cash' && Number(sale.change_amount ?? 0) > 0 && (
            <View style={styles.totalMetaRow}>
              <Text style={styles.totalMetaText}>
                Tunai {rupiah(sale.cash_received ?? 0)} · Kembalian {rupiah(sale.change_amount ?? 0)}
              </Text>
            </View>
          )}
        </View>

        {sale.is_cancelled && !!sale.cancel_reason && (
          <AlertInfo
            severity="danger"
            icon="ban"
            title="Alasan Pembatalan"
            description={sale.cancel_reason}
          />
        )}

        {!sale.is_cancelled && isTracked(sale) && (
          <OrderStatusStepper
            status={sale.order_status}
            action={allowAdvance ? { label: next.label, disabled: busy, onPress: advance } : undefined}
          />
        )}

        {!!actionError && <ErrorText assertive>{actionError}</ErrorText>}

        {/* Transaction Metadata */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Informasi Transaksi</Text>
          <Card style={styles.infoCard}>
            {infoRows.map((row, idx) => (
              <DetailRow key={row.label} icon={row.icon} label={row.label} value={row.value} bordered={idx > 0} />
            ))}
          </Card>
        </View>

        {/* Structured Order Items & Summary */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Rincian Pesanan</Text>
          <Card style={styles.receiptCard}>
            <View style={styles.itemsList}>
              {sale.transaction_items.map((item, idx) => (
                <View key={`${item.product_name_snapshot}-${idx}`} style={styles.itemRow}>
                  <View style={styles.itemLeft}>
                    <Text style={styles.itemName}>{item.product_name_snapshot}</Text>
                    {!!item.options_snapshot?.length && (
                      <Text style={styles.itemSub}>{item.options_snapshot.map((o) => o.name).join(', ')}</Text>
                    )}
                    {!!item.customer_note && (
                      <Text style={styles.itemNote}>Catatan: {item.customer_note}</Text>
                    )}
                    <Text style={styles.itemQty}>
                      {item.qty} × {rupiah(item.price_snapshot)}
                    </Text>
                  </View>
                  <Text style={styles.itemSubtotal}>{rupiah(item.subtotal)}</Text>
                </View>
              ))}
            </View>

            <View style={styles.dashedDivider} />

            <View style={styles.summaryList}>
              {discount > 0 && (
                <>
                  <View style={styles.sumRow}>
                    <Text style={styles.sumKey}>Subtotal</Text>
                    <Text style={styles.sumVal}>{rupiah(subtotal)}</Text>
                  </View>
                  <View style={styles.sumRow}>
                    <Text style={styles.sumKey}>Diskon</Text>
                    <Text style={[styles.sumVal, { color: tags.success.fg }]}>−{rupiah(discount)}</Text>
                  </View>
                </>
              )}
              <View style={styles.sumTotalRow}>
                <Text style={styles.sumTotalKey}>Total</Text>
                <Text style={styles.sumTotalVal}>{rupiah(total)}</Text>
              </View>
              {sale.payment_method === 'cash' && (
                <>
                  <View style={styles.sumRow}>
                    <Text style={styles.sumKey}>Tunai Diterima</Text>
                    <Text style={styles.sumVal}>{rupiah(sale.cash_received ?? 0)}</Text>
                  </View>
                  <View style={styles.sumRow}>
                    <Text style={styles.sumKey}>Kembalian</Text>
                    <Text style={styles.sumVal}>{rupiah(sale.change_amount ?? 0)}</Text>
                  </View>
                </>
              )}
            </View>
          </Card>
        </View>

        {/* Without tracking there is no stepper to hold the button. */}
        {!isTracked(sale) && allowAdvance && <Button title={next.label} disabled={busy} onPress={advance} />}

        {/* Destructive Cancel Action safely in scroll body */}
        {!sale.is_cancelled && can(CANCEL) && (
          <View style={styles.dangerSection}>
            <Button title="Batalkan Transaksi" variant="danger" disabled={busy} onPress={() => setPanel('cancel')} />
          </View>
        )}

        {!sale.is_cancelled && !can(CANCEL) && (
          <AlertInfo
            severity="info"
            icon="info"
            description="Anda tidak punya akses untuk membatalkan transaksi. Hubungi owner atau pengguna yang berwenang."
          />
        )}
      </Screen>

      {/* Payment Modal Sheet */}
      {panel === 'pay' && canPay(sale) && (
        <Sheet
          title="Bayar Pesanan"
          subtitle={code}
          busy={busy}
          busyLabel="Memproses..."
          onClose={() => setPanel(null)}
          footer={
            <View style={styles.footerRow}>
              <Button title="Batal" variant="secondary" disabled={busy} onPress={() => setPanel(null)} style={styles.flexBtn} />
              <Button
                title={busy ? 'Memproses...' : 'Konfirmasi Bayar'}
                disabled={busy || (!drawer && !drawerError) || !!drawer?.needsDrawer || (method === 'cash' && toNumber(cash) < total)}
                onPress={payNow}
                style={styles.flexBtn}
              />
            </View>
          }
        >
          {drawer && <DrawerSelect drawer={drawer} onChange={choose} />}
          <PaymentForm
            method={method}
            setMethod={setMethod}
            cash={cash}
            setCash={setCash}
            canDiscount={false}
            discount={null}
            setDiscount={() => {}}
            sums={{ subtotal: total, discount: 0, total }}
            isOffline={isOffline}
            setIsOffline={setIsOffline}
          />
        </Sheet>
      )}

      {/* Cancel Modal Sheet */}
      {panel === 'cancel' && !sale.is_cancelled && (
        <CancelForm
          code={code}
          paymentMethod={sale.payment_method}
          busy={busy}
          onClose={() => setPanel(null)}
          onSubmit={(body) => act(() => request(`/transactions/${sale.id}/cancel`, { method: 'POST', body }))}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  hero: { gap: 6, paddingTop: 2 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  code: { fontSize: 22, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  timestamp: { fontSize: font.caption, color: colors.muted },

  totalCard: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.divider,
    borderLeftWidth: 4,
    paddingVertical: 15,
    paddingHorizontal: 16,
    gap: 6,
  },
  totalTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  totalCaption: { fontSize: font.caption, fontWeight: '600', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  itemCountPill: { fontSize: font.caption, fontWeight: '600', color: colors.muted },
  totalAmount: { fontSize: 28, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  totalMetaRow: { paddingTop: 4, borderTopWidth: 1, borderTopColor: colors.divider },
  totalMetaText: { fontSize: font.caption, color: colors.muted },

  section: { gap: 8 },
  sectionTitle: {
    fontSize: font.caption,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    paddingHorizontal: 2,
  },
  infoCard: { paddingVertical: 0, paddingHorizontal: 0, gap: 0, overflow: 'hidden' },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 14 },
  detailRowBorder: { borderTopWidth: 1, borderTopColor: colors.divider },
  detailIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.md,
    backgroundColor: colors.imageBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailBody: { flex: 1, gap: 1 },
  detailLabel: { fontSize: font.caption, color: colors.muted },
  detailValue: { fontSize: font.body, fontWeight: '600', color: colors.text },

  receiptCard: { paddingVertical: 16, paddingHorizontal: 16, gap: 14 },
  itemsList: { gap: 12 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  itemLeft: { flex: 1, gap: 2 },
  itemName: { fontSize: font.body, fontWeight: '600', color: colors.text },
  itemSub: { fontSize: font.caption, color: colors.muted },
  itemNote: { fontSize: font.caption, color: colors.muted, fontStyle: 'italic' },
  itemQty: { fontSize: font.caption, color: colors.muted, marginTop: 1 },
  itemSubtotal: { fontSize: font.body, fontWeight: '600', color: colors.text },

  dashedDivider: { borderBottomWidth: 1, borderStyle: 'dashed', borderColor: colors.border },

  summaryList: { gap: 7 },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  sumKey: { fontSize: font.label, color: colors.muted },
  sumVal: { fontSize: font.label, fontWeight: '600', color: colors.text },
  sumTotalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 2 },
  sumTotalKey: { fontSize: font.body, fontWeight: '700', color: colors.text },
  sumTotalVal: { fontSize: font.lead, fontWeight: '800', color: colors.text },

  dangerSection: { paddingTop: 4 },
  footerRow: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
});
