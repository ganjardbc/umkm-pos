import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useAuth } from '../lib/auth';
import * as cart from '../lib/cart';
import { useCart } from '../lib/cart-context';
import { PAYMENT_LABELS } from '../printer/receipt';
import { Button, Chip, styles, toNumber } from '../ui';

export default function Cart() {
  const { outlet } = useAuth();
  const { lines, discount, pending, shift, changeQty, setDiscount, checkout, discardPending } = useCart();
  const [method, setMethod] = useState<cart.PaymentMethod>('cash');
  const [cash, setCash] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const canDiscount = !!outlet?.permissions.includes('transaction.discount');

  const sums = cart.totals(lines, canDiscount ? discount : null);
  const received = toNumber(cash);
  const short = method === 'cash' && received < sums.total;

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
      <View style={[styles.screen, styles.center]}>
        <Text accessibilityRole="header" style={styles.title}>Pembayaran belum pasti</Text>
        <Text style={styles.message}>
          Jawaban server tidak diterima. Tekan "Coba lagi": transaksi tidak akan tercatat dua kali.
        </Text>
        {!!error && <Text style={styles.error}>{error}</Text>}
        <Button title={busy ? 'Mengirim...' : 'Coba lagi'} disabled={busy} onPress={pay} />
        <Button title="Lepas" disabled={busy} onPress={giveUp} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={[styles.screen, { flex: 0, flexGrow: 1 }]} keyboardShouldPersistTaps="handled">
        {lines.map((l) => (
          <View key={l.key} style={[styles.row, styles.line]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.message}>{l.name}</Text>
              {l.options.length > 0 && <Text>{l.options.map((o) => o.name).join(', ')}</Text>}
              <Text>{cart.rupiah(l.unitPrice * l.qty)}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={`Kurangi ${l.name}`} onPress={() => changeQty(l.key, l.qty - 1)} style={styles.chip}>
              <Text style={styles.bold}>−</Text>
            </Pressable>
            <Text style={styles.bold}>{l.qty}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`Tambah ${l.name}`} onPress={() => changeQty(l.key, l.qty + 1)} style={styles.chip}>
              <Text style={styles.bold}>+</Text>
            </Pressable>
          </View>
        ))}

        {canDiscount && (
          <>
            <Text style={styles.bold}>Diskon</Text>
            <View style={styles.chips}>
              <Chip label="Tanpa" selected={!discount} onPress={() => setDiscount(null)} />
              <Chip label="Rp" selected={discount?.type === 'amount'} onPress={() => setDiscount({ type: 'amount', value: 0 })} />
              <Chip label="%" selected={discount?.type === 'percent'} onPress={() => setDiscount({ type: 'percent', value: 0 })} />
            </View>
            {discount && (
              <TextInput
                accessibilityLabel="Nilai diskon"
                keyboardType="number-pad"
                onChangeText={(text) => {
                  const value = toNumber(text);
                  setDiscount({ type: discount.type, value: discount.type === 'percent' ? Math.min(value, 100) : value });
                }}
                placeholder={discount.type === 'percent' ? 'Persen' : 'Rupiah'}
                style={styles.input}
                value={discount.value ? String(discount.value) : ''}
              />
            )}
          </>
        )}

        {sums.discount > 0 && (
          <Text style={styles.message}>
            Subtotal {cart.rupiah(sums.subtotal)} · Diskon -{cart.rupiah(sums.discount)}
          </Text>
        )}
        <Text style={styles.title}>Total {cart.rupiah(sums.total)}</Text>

        <View style={styles.chips}>
          {(['cash', 'debit', 'e-wallet', 'qris'] as const).map((m) => (
            <Chip key={m} label={PAYMENT_LABELS[m]} selected={method === m} onPress={() => setMethod(m)} />
          ))}
        </View>
        {method === 'cash' ? (
          <>
            <TextInput
              accessibilityLabel="Uang diterima"
              keyboardType="number-pad"
              onChangeText={setCash}
              placeholder="Uang diterima (Rp)"
              style={styles.input}
              value={cash}
            />
            <Chip label="Uang pas" selected={false} onPress={() => setCash(String(Math.ceil(sums.total)))} />
            <Text style={styles.message}>Kembalian: {cart.rupiah(Math.max(0, received - sums.total))}</Text>
          </>
        ) : (
          <Text style={styles.message}>Pastikan pembayaran sudah diterima sebelum menekan Bayar.</Text>
        )}

        {!shift.canSell && <Text style={styles.error}>Kasir belum siap. Kembali ke layar sebelumnya.</Text>}
        {!!error && <Text accessibilityLiveRegion="assertive" style={styles.error}>{error}</Text>}
        <Button
          title={busy ? 'Memproses...' : `Bayar ${cart.rupiah(sums.total)}`}
          disabled={busy || !lines.length || short || !shift.canSell}
          onPress={pay}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
