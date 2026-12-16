import { router, Stack } from 'expo-router';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Icon } from '../../../components/Icon';
import { InfoRow } from '../../../components/InfoRow';
import { Screen } from '../../../components/Screen';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';
import { colors, radius } from '../../../styles/theme';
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
    Alert.alert('Kosongkan Keranjang', 'Apakah Anda yakin ingin mengosongkan keranjang?', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Kosongkan', style: 'destructive', onPress: clear },
    ]);

  const order = () =>
    Alert.alert('Buat Pesanan', 'Pesanan dibuat tanpa pembayaran dan bisa dibayar nanti.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Ya, Buat Pesanan', onPress: () => pay('pending') },
    ]);

  const header = (
    <Stack.Screen
      options={{
        headerRight: () =>
          !pending && !!lines.length ? <Button small title="Kosongkan" variant="danger" onPress={emptyCart} /> : null,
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
        title={`Keranjang (${count})`}
        footer={
          // Nothing to total or send while empty.
          !lines.length ? undefined : (
          <>
            {!shift.canSell && <Text style={common.error}>Kasir belum siap. Kembali ke layar sebelumnya.</Text>}
            {!!error && <Text accessibilityLiveRegion="assertive" style={common.error}>{error}</Text>}
            <InfoRow label={`Total (${count})`} value={cart.rupiah(sums.subtotal)} labelStyle={common.message} valueStyle={common.price} />
            {addTo ? (
              <Button title={busy ? 'Mengirim...' : `Tambahkan ke pesanan ${addTo.label}`} disabled={blocked} onPress={add} />
            ) : (
              <>
                {/* The API takes no discount on an unpaid order. */}
                <Button title="Buat Pesanan (bayar nanti)" variant="outline" disabled={blocked || sums.discount > 0} onPress={order} />
                <Button title={busy ? 'Memproses...' : 'Lanjut ke Pembayaran'} disabled={blocked} onPress={() => router.push('/payment')} />
              </>
            )}
          </>
          )
        }
      >
        {addTo && (
          <>
            <Text style={common.message}>Menambah item ke pesanan {addTo.label}.</Text>
            <Button title="Cek pesanan" variant="text" onPress={() => router.push(`/transaction/${addTo.id}`)} />
            <Button title="Batalkan penambahan" variant="text" onPress={() => setAddTo(null)} />
          </>
        )}
        {!lines.length && (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Icon name="cart" size={32} color={colors.primary} />
            </View>
            <Text style={common.bold}>Keranjang masih kosong</Text>
            <Text style={[common.muted, styles.emptyText]}>Tambahkan produk dari halaman kasir.</Text>
            <Button title="Pilih Produk" onPress={() => router.dismissTo('/cashier')} />
          </View>
        )}
        {lines.map((l) => (
          <CartLineCard
            key={l.key}
            line={l}
            full={cart.qtyInCart(lines, l.productId) >= l.stock}
            onQty={(qty) => changeQty(l.key, qty)}
            onNote={(note) => setNote(l.key, note)}
          />
        ))}
        {!addTo && sums.discount > 0 && (
          <>
            <Text style={common.muted}>Diskon -{cart.rupiah(sums.discount)} terpasang, jadi bayar nanti tidak tersedia.</Text>
            <Button title="Hapus diskon" variant="text" onPress={() => setDiscount(null)} />
          </>
        )}
        {!addTo && !!lines.length && <OrderFields />}
      </Screen>
      <LoadingOverlay visible={busy} />
    </>
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  emptyIcon: { width: 80, height: 80, borderRadius: radius.full, backgroundColor: colors.primary50, alignItems: 'center', justifyContent: 'center' },
  emptyText: { textAlign: 'center', marginBottom: 4 },
});
