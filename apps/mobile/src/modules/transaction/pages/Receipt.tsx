import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { AlertInfo } from '../../../components/AlertInfo';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Icon } from '../../../components/Icon';
import { Screen } from '../../../components/Screen';
import { useAuth } from '../../../helpers/auth';
import { dateTime, rupiah } from '../../../helpers/format';
import { colors, font, radius, tags } from '../../../styles/theme';
import { useCart } from '../../cashier/stores/cart-context';
import { ReceiptActions } from '../components/ReceiptActions';
import { PAYMENT_LABELS } from '../utils/receipt';

export default function Receipt() {
  const { session, outlet } = useAuth();
  const { lastSale, expectedTotal } = useCart();
  if (!lastSale || !session || !outlet) return null;

  const header = { outlet: outlet.name, cashier: session.userName };
  const methodLabel = lastSale.payment_method
    ? (PAYMENT_LABELS[lastSale.payment_method] ?? lastSale.payment_method)
    : 'Tunai';
  const discount = Number(lastSale.discount_amount ?? 0);
  const total = Number(lastSale.total_amount ?? 0);
  const subtotal = total + discount;
  const receiptNo = `#${lastSale.id.slice(0, 8).toUpperCase()}`;

  return (
    <Screen footer={<Button title="Transaksi Baru" onPress={() => router.dismissTo('/cashier')} />}>
      {/* Success Hero */}
      <View style={styles.hero}>
        <View style={styles.checkCircle}>
          <Icon name="check" size={26} color={tags.success.fg} />
        </View>
        <Text style={styles.subtitle}>Transaksi Berhasil</Text>
        <Text adjustsFontSizeToFit numberOfLines={1} style={styles.total}>
          {rupiah(total)}
        </Text>
        <View style={styles.metaPill}>
          <Text style={styles.metaText}>
            {methodLabel} · {dateTime(lastSale.created_at)}
          </Text>
        </View>
      </View>

      {expectedTotal !== null && (
        <AlertInfo
          severity="warn"
          icon="warning"
          description={`Harga berubah: keranjang menampilkan ${rupiah(expectedTotal)}. Tagih sesuai total di struk ini.`}
        />
      )}

      {/* Prominent Change Banner for Cash */}
      {lastSale.payment_method === 'cash' && (
        <View style={styles.changeBanner}>
          <Text style={styles.changeLabel}>Kembalian</Text>
          <Text style={styles.changeValue}>{rupiah(lastSale.change_amount ?? 0)}</Text>
        </View>
      )}

      {/* Structured Digital Receipt */}
      <Card style={styles.receiptCard}>
        {/* Store & Transaction Header */}
        <View style={styles.receiptHeader}>
          <Text style={styles.outletName}>{header.outlet}</Text>
          <View style={styles.receiptMetaGrid}>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>No. Struk</Text>
              <Text style={styles.metaVal}>{receiptNo}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>Kasir</Text>
              <Text style={styles.metaVal}>{header.cashier}</Text>
            </View>
            <View style={styles.metaRow}>
              <Text style={styles.metaKey}>Waktu</Text>
              <Text style={styles.metaVal}>{dateTime(lastSale.created_at)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.dashedDivider} />

        {/* Line Items */}
        <View style={styles.itemsSection}>
          {lastSale.transaction_items.map((item, idx) => (
            <View key={`${item.product_name_snapshot}-${idx}`} style={styles.itemRow}>
              <View style={styles.itemLeft}>
                <Text style={styles.itemName}>{item.product_name_snapshot}</Text>
                {!!item.options_snapshot?.length && (
                  <Text style={styles.itemSub}>
                    {item.options_snapshot.map((o) => o.name).join(', ')}
                  </Text>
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

        {/* Payment Summary */}
        <View style={styles.summarySection}>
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
          <View style={styles.sumRowTotal}>
            <Text style={styles.sumTotalKey}>Total</Text>
            <Text style={styles.sumTotalVal}>{rupiah(total)}</Text>
          </View>
          <View style={styles.sumRow}>
            <Text style={styles.sumKey}>Metode Pembayaran</Text>
            <Text style={styles.sumVal}>{methodLabel}</Text>
          </View>
          {lastSale.payment_method === 'cash' && (
            <>
              <View style={styles.sumRow}>
                <Text style={styles.sumKey}>Tunai Diterima</Text>
                <Text style={styles.sumVal}>{rupiah(lastSale.cash_received ?? 0)}</Text>
              </View>
              <View style={styles.sumRow}>
                <Text style={styles.sumKey}>Kembalian</Text>
                <Text style={styles.sumVal}>{rupiah(lastSale.change_amount ?? 0)}</Text>
              </View>
            </>
          )}
        </View>

        <View style={styles.dashedDivider} />

        <Text style={styles.thankYou}>Terima kasih atas kunjungan Anda</Text>
      </Card>

      {/* Print & Share Actions */}
      <ReceiptActions sale={lastSale} header={header} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: 6, paddingTop: 8, paddingBottom: 4 },
  checkCircle: {
    width: 58,
    height: 58,
    borderRadius: radius.full,
    backgroundColor: tags.success.bg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  subtitle: { fontSize: font.lead, fontWeight: '700', color: colors.text },
  total: { fontSize: 32, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  metaPill: {
    marginTop: 2,
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: radius.full,
    backgroundColor: colors.imageBg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  metaText: { fontSize: font.caption, color: colors.muted, fontWeight: '600' },

  changeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: radius.xl,
    backgroundColor: tags.success.bg,
  },
  changeLabel: { fontSize: font.body, fontWeight: '600', color: tags.success.fg },
  changeValue: { fontSize: font.title, fontWeight: '800', color: tags.success.fg },

  receiptCard: { paddingVertical: 18, paddingHorizontal: 16, gap: 14 },
  receiptHeader: { gap: 10 },
  outletName: {
    fontSize: font.lead,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  receiptMetaGrid: { gap: 5 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  metaKey: { fontSize: font.caption, color: colors.muted },
  metaVal: { fontSize: font.caption, fontWeight: '600', color: colors.text },

  dashedDivider: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
  },

  itemsSection: { gap: 12 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  itemLeft: { flex: 1, gap: 2 },
  itemName: { fontSize: font.body, fontWeight: '600', color: colors.text },
  itemSub: { fontSize: font.caption, color: colors.muted },
  itemNote: { fontSize: font.caption, color: colors.muted, fontStyle: 'italic' },
  itemQty: { fontSize: font.caption, color: colors.muted, marginTop: 1 },
  itemSubtotal: { fontSize: font.body, fontWeight: '600', color: colors.text },

  summarySection: { gap: 7 },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  sumKey: { fontSize: font.label, color: colors.muted },
  sumVal: { fontSize: font.label, fontWeight: '600', color: colors.text },
  sumRowTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  sumTotalKey: { fontSize: font.body, fontWeight: '700', color: colors.text },
  sumTotalVal: { fontSize: font.lead, fontWeight: '800', color: colors.text },

  thankYou: {
    fontSize: font.caption,
    color: colors.muted,
    textAlign: 'center',
  },
});
