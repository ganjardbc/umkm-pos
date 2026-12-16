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
import { PaymentForm } from '../components/PaymentForm';
import { common } from '../../../styles/common';
import { toNumber } from '../../../helpers/number';
import { DISCOUNT } from '../services/rbac';

export default function Cart() {
  const { outlet } = useAuth();
  const { lines, discount, pending, shift, changeQty, setDiscount, clear, checkout, discardPending } = useCart();
  const [method, setMethod] = useState<cart.PaymentMethod>('cash');
  const [cash, setCash] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const canDiscount = !!outlet?.permissions.includes(DISCOUNT);

  const sums = cart.totals(lines, canDiscount ? discount : null);
  const received = toNumber(cash);
  const short = method === 'cash' && received < sums.total;
  const count = lines.reduce((sum, l) => sum + l.qty, 0);

  const emptyCart = () =>
    Alert.alert('Kosongkan Keranjang', 'Apakah Anda yakin ingin mengosongkan keranjang?', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Kosongkan', style: 'destructive', onPress: clear },
    ]);

  const pay = async () => {
    setBusy(true);
    setError('');
    try {
      await checkout(method, received);
      router.replace('/receipt');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  const giveUp = () =>
    Alert.alert('Lepas pembayaran ini?', 'Cek dulu di web apakah transaksinya sudah tercatat, supaya tidak tercatat dua kali.', [
      { text: 'Kembali', style: 'cancel' },
      { text: 'Lepas', style: 'destructive', onPress: discardPending },
    ]);

  if (pending) {
    return (
      <Screen title="Pembayaran belum pasti">
        <Text style={common.message}>
          Jawaban server tidak diterima. Tekan "Coba lagi": transaksi tidak akan tercatat dua kali.
        </Text>
        {!!error && <Text style={common.error}>{error}</Text>}
        <Button title={busy ? 'Mengirim...' : 'Coba lagi'} disabled={busy} onPress={pay} />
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
          <Button
            title={busy ? 'Memproses...' : `Bayar Sekarang · ${cart.rupiah(sums.total)}`}
            disabled={busy || !lines.length || short || !shift.canSell}
            onPress={pay}
          />
        </>
      }
    >
      {!lines.length && <EmptyText>Keranjang masih kosong</EmptyText>}
      {!!lines.length && <Button title="Kosongkan" variant="danger" onPress={emptyCart} />}
      {lines.map((l) => (
        <CartLineCard key={l.key} line={l} onQty={(qty) => changeQty(l.key, qty)} />
      ))}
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
    </Screen>
  );
}
