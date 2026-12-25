import { Pressable, StyleSheet, Text, View } from 'react-native';

import { rupiah } from '../../../helpers/format';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Field } from '../../../components/Field';
import { InfoRow } from '../../../components/InfoRow';
import { toNumber } from '../../../helpers/number';
import { common } from '../../../styles/common';
import { colors, tags } from '../../../styles/theme';
import { PAYMENT_LABELS } from '../../transaction/utils/receipt';
import * as cart from '../helpers/cart';

// Same notes as the web's payment modal.
const CASH_BILLS = [1000, 2000, 5000, 10000, 20000, 50000, 100000];

export function PaymentForm(props: {
  method: cart.PaymentMethod;
  setMethod: (method: cart.PaymentMethod) => void;
  cash: string;
  setCash: (cash: string) => void;
  canDiscount: boolean;
  discount: cart.Discount;
  setDiscount: (discount: cart.Discount) => void;
  sums: ReturnType<typeof cart.totals>;
}) {
  const { method, setMethod, cash, setCash, canDiscount, discount, setDiscount, sums } = props;
  const received = toNumber(cash);
  return (
    <Card>
      <View style={common.chips}>
        {(['cash', 'debit', 'e-wallet', 'qris'] as const).map((m) => (
          <Pressable
            key={m}
            accessibilityRole="radio"
            accessibilityState={{ checked: method === m }}
            onPress={() => setMethod(m)}
            style={[styles.tile, method === m && styles.tileOn]}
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
              Subtotal {rupiah(sums.subtotal)}, diskon -{rupiah(sums.discount)}
            </Text>
          )}
        </>
      )}

      <View style={styles.box}>
  <InfoRow label="Total Pembayaran" value={rupiah(sums.total)} labelStyle={common.message} valueStyle={common.price} />
</View>

      {method === 'cash' ? (
        <>
          <Field
            label="Uang Tunai Diterima"
            keyboardType="number-pad"
            // Shown as rupiah, kept as digits.
            onChangeText={(text) => setCash(text.replace(/\D/g, ''))}
            placeholder="Rp0"
            value={cash ? rupiah(cash) : ''}
          />
          <View style={common.chips}>
            <Button small title="Uang Pas" onPress={() => setCash(String(Math.ceil(sums.total)))} />
            {CASH_BILLS.map((bill) => (
              <Button key={bill} small title={`+${rupiah(bill)}`} variant="secondary" onPress={() => setCash(String(received + bill))} />
            ))}
            {!!cash && <Button small title="Hapus" variant="text" onPress={() => setCash('')} />}
          </View>
          <View style={styles.box}>
  <InfoRow label="Kembalian" value={rupiah(Math.max(0, received - sums.total))} labelStyle={common.message} valueStyle={[common.productName, { color: colors.success }]} />
</View>
        </>
      ) : (
        <Text style={common.muted}>Pastikan pembayaran sudah diterima sebelum menekan Bayar.</Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  tile: { flexBasis: '45%', flexGrow: 1, borderWidth: 1, borderColor: colors.divider, borderRadius: 8, paddingVertical: 16, alignItems: 'center' },
  tileOn: { borderColor: colors.primary, backgroundColor: colors.primary50 },
  box: { backgroundColor: tags.secondary.bg, borderRadius: 8, padding: 12 },
});
