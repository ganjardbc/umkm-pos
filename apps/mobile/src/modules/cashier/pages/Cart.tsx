import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Text } from 'react-native';

import { useAuth } from '../../../helpers/auth';
import * as cart from '../helpers/cart';
import { useCart } from '../stores/cart-context';
import { Button } from '../../../components/Button';
import { EmptyText } from '../../../components/EmptyText';
import { Screen } from '../../../components/Screen';
import { CartLineCard } from '../components/CartLineCard';
import { OrderFields } from '../components/OrderFields';
import { PaymentForm } from '../components/PaymentForm';
import { common } from '../../../styles/common';
import { toNumber } from '../../../helpers/number';
import { DISCOUNT } from '../services/rbac';
import { READ } from '../../transaction/services/rbac';

export default function Cart() {
  const { outlet } = useAuth();
  const { lines, discount, pending, addTo, shift, changeQty, setDiscount, setAddTo, clear, checkout, addToOrder, discardPending } = useCart();
  const [method, setMethod] = useState<cart.PaymentMethod>('cash');
  const [cash, setCash] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const canDiscount = !!outlet?.permissions.includes(DISCOUNT) && !addTo;

  const sums = cart.totals(lines, canDiscount ? discount : null);
  const received = toNumber(cash);
  const short = method === 'cash' && received < sums.total;
  const count = lines.reduce((sum, l) => sum + l.qty, 0);
  const blocked = busy || !lines.length || !shift.canSell;

  const emptyCart = () =>
    Alert.alert('Kosongkan Keranjang', 'Apakah Anda yakin ingin mengosongkan keranjang?', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Kosongkan', style: 'destructive', onPress: clear },
    ]);

  const run = async (send: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await send();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const openOrder = (id: string) => {
    router.dismissTo('/cashier');
    if (outlet?.permissions.includes(READ)) router.push(`/transaction/${id}`);
    else Alert.alert('Pesanan tersimpan');
  };

  const pay = (how: cart.PaymentMethod | 'pending') =>
    run(async () => {
      const sale = await checkout(how, received);
      if (!sale) return;
      // A retried order comes back through here too, so look at what was recorded.
      if (sale.payment_method === 'pending') openOrder(sale.id);
      else router.replace('/receipt');
    });

  const add = () =>
    run(async () => {
      const id = await addToOrder();
      if (id) openOrder(id);
    });

  const order = () =>
    Alert.alert('Buat Pesanan', 'Pesanan dibuat tanpa pembayaran dan bisa dibayar nanti.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Ya, Buat Pesanan', onPress: () => pay('pending') },
    ]);

  const giveUp = () =>
    Alert.alert('Lepas pembayaran ini?', 'Cek dulu di web apakah transaksinya sudah tercatat, supaya tidak tercatat dua kali.', [
      { text: 'Kembali', style: 'cancel' },
      { text: 'Lepas', style: 'destructive', onPress: discardPending },
    ]);

  if (pending) {
    return (
      <Screen title="Pengiriman belum pasti">
        <Text style={common.message}>
          Jawaban server tidak diterima. Tekan "Coba lagi": transaksi tidak akan tercatat dua kali.
        </Text>
        {!!error && <Text style={common.error}>{error}</Text>}
        {/* The stored payload is resent; the argument is ignored. */}
        <Button title={busy ? 'Mengirim...' : 'Coba lagi'} disabled={busy} onPress={() => pay(method)} />
        <Button title="Lepas" variant="danger" disabled={busy} onPress={giveUp} />
      </Screen>
    );
  }

  return (
    <Screen
      title={`Keranjang (${count})`}
      footer={
        <>
          {!shift.canSell && <Text style={common.error}>Kasir belum siap. Kembali ke layar sebelumnya.</Text>}
          {!!error && <Text accessibilityLiveRegion="assertive" style={common.error}>{error}</Text>}
          {addTo ? (
            <Button title={busy ? 'Mengirim...' : `Tambahkan ke pesanan ${addTo.label}`} disabled={blocked} onPress={add} />
          ) : (
            <>
              <Button
                title={busy ? 'Memproses...' : `Bayar Sekarang · ${cart.rupiah(sums.total)}`}
                disabled={blocked || short}
                onPress={() => pay(method)}
              />
              {/* The API takes no discount on an unpaid order. */}
              <Button title="Buat Pesanan (bayar nanti)" variant="outline" disabled={blocked || sums.discount > 0} onPress={order} />
            </>
          )}
        </>
      }
    >
      {addTo && (
        <>
          <Text style={common.message}>Menambah item ke pesanan {addTo.label}.</Text>
          <Button title="Cek pesanan" variant="text" onPress={() => router.push(`/transaction/${addTo.id}`)} />
          <Button title="Batalkan penambahan" variant="text" onPress={() => setAddTo(null)} />
        </>
      )}
      {!lines.length && <EmptyText>Keranjang masih kosong</EmptyText>}
      {!!lines.length && <Button title="Kosongkan" variant="danger" onPress={emptyCart} />}
      {lines.map((l) => (
        <CartLineCard key={l.key} line={l} onQty={(qty) => changeQty(l.key, qty)} />
      ))}
      {!addTo && (
        <>
          <OrderFields />
          <PaymentForm
            method={method}
            setMethod={setMethod}
            cash={cash}
            setCash={setCash}
            canDiscount={canDiscount}
            discount={discount}
            setDiscount={setDiscount}
            sums={sums}
          />
        </>
      )}
    </Screen>
  );
}
