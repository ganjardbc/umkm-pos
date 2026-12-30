import { router, Stack } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { showConfirm } from '../../../components/ConfirmDialog';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorText } from '../../../components/ErrorText';
import { Icon } from '../../../components/Icon';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { Screen } from '../../../components/Screen';
import { useAuth } from '../../../helpers/auth';
import { rupiah } from '../../../helpers/format';
import { colors, font, radius, tags } from '../../../styles/theme';
import { CartLineCard } from '../components/CartLineCard';
import { OrderFields } from '../components/OrderFields';
import { PendingSale } from '../components/PendingSale';
import * as cart from '../helpers/cart';
import { useCheckout } from '../hooks/useCheckout';
import { DISCOUNT } from '../services/rbac';
import { useCart } from '../stores/cart-context';

export default function Cart() {
  const { outlet } = useAuth();
  const { lines, discount, pending, addTo, shift, changeQty, setNote, setDiscount, setAddTo, clear } = useCart();
  const { busy, error, pay, add } = useCheckout();

  const sums = cart.totals(lines, outlet?.permissions.includes(DISCOUNT) && !addTo ? discount : null);
  const count = lines.reduce((sum, l) => sum + l.qty, 0);
  const blocked = busy || !lines.length || !shift.canSell;

  const emptyCart = () =>
    showConfirm({
      title: 'Kosongkan Keranjang',
      message: 'Apakah Anda yakin ingin mengosongkan keranjang?',
      confirmText: 'Kosongkan',
      tone: 'danger',
      onConfirm: clear,
    });

  const order = () =>
    showConfirm({
      title: 'Buat Pesanan',
      message: 'Pesanan dibuat tanpa pembayaran dan bisa dibayar nanti.',
      confirmText: 'Buat Pesanan',
      onConfirm: () => pay('pending'),
    });

  const clearButton = !pending && !!lines.length ? (
    <Button small title="Kosongkan" variant="danger" onPress={emptyCart} />
  ) : null;

  const header = (
    <Stack.Screen
      options={{
        headerRight: () => clearButton,
        // iOS only, overrides headerRight: without it iOS 26 wraps the button in a glass capsule.
        unstable_headerRightItems: () =>
          clearButton ? [{ type: 'custom', hidesSharedBackground: true, element: clearButton }] : [],
      }}
    />
  );

  if (pending) {
    return (
      <>
        {header}
        {/* The stored payload is resent; the method is ignored. */}
        <PendingSale busy={busy} error={error} onRetry={() => pay('cash')} />
        <LoadingOverlay visible={busy} />
      </>
    );
  }

  return (
    <>
      {header}
      <Screen
        title="Keranjang"
        titleBadge={count ? `${count} item` : undefined}
        footer={
          // Nothing to total or send while empty.
          !lines.length ? undefined : (
            <View style={styles.footer}>
              {!shift.canSell && <ErrorText>Kasir belum siap. Kembali ke layar sebelumnya.</ErrorText>}
              {!!error && <ErrorText assertive>{error}</ErrorText>}

              <View style={styles.totalRow}>
                <View>
                  <Text style={styles.totalLabel}>Total ({count} item)</Text>
                  {sums.discount > 0 && (
                    <Text style={styles.discountHint}>Termasuk diskon −{rupiah(sums.discount)}</Text>
                  )}
                </View>
                <Text style={styles.totalValue}>{rupiah(sums.total)}</Text>
              </View>

              {addTo ? (
                <Button
                  title={busy ? 'Mengirim...' : `Tambahkan ke Pesanan ${addTo.label}`}
                  disabled={blocked}
                  onPress={add}
                />
              ) : (
                <View style={styles.actionRow}>
                  {/* The API takes no discount on an unpaid order. */}
                  <Button
                    title="Bayar Nanti"
                    variant="outline"
                    disabled={blocked || sums.discount > 0}
                    onPress={order}
                    style={styles.secondaryBtn}
                  />
                  <Button
                    title={busy ? 'Memproses...' : 'Lanjut Bayar'}
                    disabled={blocked}
                    onPress={() => router.push('/payment')}
                    style={styles.primaryBtn}
                  />
                </View>
              )}
              {!addTo && sums.discount > 0 && (
                <Text style={styles.discountHint}>Bayar Nanti tidak bisa dipakai untuk pesanan berdiskon.</Text>
              )}
            </View>
          )
        }
      >
        {addTo && (
          <View style={styles.addToBanner}>
            <View style={styles.addToTop}>
              <Icon name="info" size={16} color={tags.info.fg} />
              <Text style={styles.addToText}>Menambah item ke pesanan {addTo.label}</Text>
            </View>
            <View style={styles.addToActions}>
              <Button small title="Cek Pesanan" variant="outline" onPress={() => router.push(`/transaction/${addTo.id}`)} />
              <Button small title="Batalkan" variant="text" onPress={() => setAddTo(null)} />
            </View>
          </View>
        )}

        {!lines.length && (
          <EmptyState
            icon="cart"
            title="Keranjang masih kosong"
            description="Tambahkan produk dari halaman kasir."
            action={{ title: 'Pilih Produk', onPress: () => router.dismissTo('/cashier') }}
          />
        )}

        {!!lines.length && (
          <View style={styles.listSection}>
            {lines.map((l) => (
              <CartLineCard
                key={l.key}
                line={l}
                full={cart.qtyInCart(lines, l.productId) >= l.stock}
                onQty={(qty) => changeQty(l.key, qty)}
                onNote={(note) => setNote(l.key, note)}
              />
            ))}
          </View>
        )}

        {!addTo && sums.discount > 0 && (
          <View style={styles.discountBanner}>
            <View style={styles.discountLeft}>
              <Icon name="tags" size={15} color={tags.warn.fg} />
              <Text style={styles.discountText}>
                Diskon −{rupiah(sums.discount)} aktif (Bayar Nanti tidak tersedia).
              </Text>
            </View>
            <Pressable hitSlop={8} onPress={() => setDiscount(null)}>
              <Text style={styles.discountRemove}>Hapus</Text>
            </Pressable>
          </View>
        )}

        {!addTo && !!lines.length && <OrderFields />}
      </Screen>
      <LoadingOverlay visible={busy} />
    </>
  );
}

const styles = StyleSheet.create({
  listSection: { gap: 10 },

  addToBanner: {
    padding: 12,
    borderRadius: radius.xl,
    backgroundColor: tags.info.bg,
    gap: 10,
  },
  addToTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  addToText: { flex: 1, fontSize: font.label, fontWeight: '600', color: tags.info.fg },
  addToActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },

  discountBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: radius.xl,
    backgroundColor: tags.warn.bg,
  },
  discountLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  discountText: { flex: 1, fontSize: font.caption, color: tags.warn.fg, lineHeight: 17 },
  discountRemove: { fontSize: font.caption, fontWeight: '700', color: tags.warn.fg },

  footer: { gap: 10 },
  totalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  totalLabel: { fontSize: font.label, fontWeight: '600', color: colors.muted },
  discountHint: { fontSize: font.caption, color: tags.success.fg, marginTop: 1 },
  totalValue: { fontSize: font.title, fontWeight: '800', color: colors.text },
  actionRow: { flexDirection: 'row', gap: 10 },
  secondaryBtn: { flex: 1 },
  primaryBtn: { flex: 1.35 },
});
