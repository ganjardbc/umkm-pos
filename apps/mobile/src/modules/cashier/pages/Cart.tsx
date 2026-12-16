import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useAuth } from '../../../helpers/auth';
import * as cart from '../helpers/cart';
import { useCart } from '../stores/cart-context';
import { PAYMENT_LABELS } from '../../transaction/utils/receipt';
import { colors } from '../../../styles/theme';
import { Button } from '../../../components/Button';
import { Field } from '../../../components/Field';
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
      <View style={[common.appScreen, common.center]}>
        <Text accessibilityRole="header" style={common.title}>Pembayaran belum pasti</Text>
        <Text style={common.message}>
          Jawaban server tidak diterima. Tekan "Coba lagi": transaksi tidak akan tercatat dua kali.
        </Text>
        {!!error && <Text style={common.error}>{error}</Text>}
        <Button title={busy ? 'Mengirim...' : 'Coba lagi'} disabled={busy} onPress={pay} />
        <Button title="Lepas" variant="danger" disabled={busy} onPress={giveUp} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.appBg }}>
      <Stack.Screen options={{ title: `Keranjang (${count})` }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled">
        {!lines.length && <Text style={[common.muted, { textAlign: 'center' }]}>Keranjang masih kosong</Text>}
        {!!lines.length && <Button title="Kosongkan" variant="danger" onPress={emptyCart} />}
        {lines.map((l) => (
          <View key={l.key} style={[common.card, common.productCard]}>
            <View style={common.between}>
              <Text style={[common.productName, { flex: 1 }]}>{l.name}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={`Hapus ${l.name}`} hitSlop={12} onPress={() => changeQty(l.key, 0)}>
                <Text style={{ color: colors.danger }}>Hapus</Text>
              </Pressable>
            </View>
            {l.options.map((o) => (
              <Text key={o.option_id} style={common.muted}>
                {o.group_name}: {o.name}
                {o.price_delta > 0 ? ` (+${cart.rupiah(o.price_delta)})` : ''}
              </Text>
            ))}
            <View style={common.between}>
              <Text style={[common.productName, { color: colors.primary }]}>{cart.rupiah(l.unitPrice)}</Text>
              <View style={[common.line, { gap: 8 }]}>
                <Pressable accessibilityRole="button" accessibilityLabel={`Kurangi ${l.name}`} onPress={() => changeQty(l.key, l.qty - 1)} style={common.round}>
                  <Text style={common.roundText}>−</Text>
                </Pressable>
                <Text style={[common.productName, { minWidth: 28, textAlign: 'center' }]}>{l.qty}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={`Tambah ${l.name}`} onPress={() => changeQty(l.key, l.qty + 1)} style={common.round}>
                  <Text style={common.roundText}>+</Text>
                </Pressable>
              </View>
            </View>
            <View style={[common.between, { borderTopWidth: 1, borderColor: colors.divider, paddingTop: 12 }]}>
              <Text style={common.message}>Subtotal</Text>
              <Text style={common.productName}>{cart.rupiah(l.unitPrice * l.qty)}</Text>
            </View>
          </View>
        ))}

        <View style={[common.card, common.productCard]}>
          <View style={common.chips}>
            {(['cash', 'debit', 'e-wallet', 'qris'] as const).map((m) => (
              <Pressable
                key={m}
                accessibilityRole="radio"
                accessibilityState={{ checked: method === m }}
                onPress={() => setMethod(m)}
                style={[common.tile, method === m && common.tileOn]}
              >
                <Text style={[common.productName, { color: method === m ? colors.primary : colors.faint }]}>{PAYMENT_LABELS[m]}</Text>
              </Pressable>
            ))}
          </View>

          {canDiscount && (
            <>
              <Text style={common.label}>Diskon</Text>
              <View style={common.chips}>
                {(['amount', 'percent'] as const).map((type) => (
                  <Button
                    key={type}
                    title={type === 'amount' ? 'Rp' : '%'}
                    variant={discount?.type === type ? undefined : 'outline'}
                    // Tapping the active type again turns the discount off, like the web.
                    onPress={() => setDiscount(discount?.type === type ? null : { type, value: 0 })}
                  />
                ))}
              </View>
              {discount && (
                <Field
                  label={discount.type === 'percent' ? 'Nilai diskon (%)' : 'Nilai diskon (Rp)'}
                  keyboardType="number-pad"
                  onChangeText={(text) => {
                    const value = toNumber(text);
                    setDiscount({ type: discount.type, value: discount.type === 'percent' ? Math.min(value, 100) : value });
                  }}
                  value={discount.value ? String(discount.value) : ''}
                />
              )}
              {sums.discount > 0 && (
                <Text style={common.muted}>
                  Subtotal {cart.rupiah(sums.subtotal)}, diskon -{cart.rupiah(sums.discount)}
                </Text>
              )}
            </>
          )}

          <View style={[common.box, common.between]}>
            <Text style={common.message}>Total Pembayaran</Text>
            <Text style={common.price}>{cart.rupiah(sums.total)}</Text>
          </View>

          {method === 'cash' ? (
            <>
              <Field label="Uang Tunai Diterima" keyboardType="number-pad" onChangeText={setCash} value={cash} />
              <Button title="Uang Pas" variant="outline" onPress={() => setCash(String(Math.ceil(sums.total)))} />
              <View style={[common.box, common.between]}>
                <Text style={common.message}>Kembalian</Text>
                <Text style={[common.productName, { color: '#059669' }]}>{cart.rupiah(Math.max(0, received - sums.total))}</Text>
              </View>
            </>
          ) : (
            <Text style={common.muted}>Pastikan pembayaran sudah diterima sebelum menekan Bayar.</Text>
          )}
        </View>
      </ScrollView>

      <View style={common.footer}>
        {!shift.canSell && <Text style={common.error}>Kasir belum siap. Kembali ke layar sebelumnya.</Text>}
        {!!error && <Text accessibilityLiveRegion="assertive" style={common.error}>{error}</Text>}
        <Button
          title={busy ? 'Memproses...' : `Bayar Sekarang · ${cart.rupiah(sums.total)}`}
          disabled={busy || !lines.length || short || !shift.canSell}
          onPress={pay}
        />
      </View>
    </KeyboardAvoidingView>
  );
}
