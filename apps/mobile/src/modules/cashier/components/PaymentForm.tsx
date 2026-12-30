import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AlertInfo } from '../../../components/AlertInfo';
import { Card } from '../../../components/Card';
import { Field } from '../../../components/Field';
import { Icon, type IconName } from '../../../components/Icon';
import { SwitchCard } from '../../../components/SwitchCard';
import { rupiah } from '../../../helpers/format';
import { toNumber } from '../../../helpers/number';
import { common } from '../../../styles/common';
import { colors, font, radius, tags } from '../../../styles/theme';
import { PAYMENT_LABELS } from '../../transaction/utils/receipt';
import * as cart from '../helpers/cart';

// Same notes as the web's payment modal, arranged into 2 neat 4-column rows.
const BILL_ROWS: { amount: number; label: string }[][] = [
  [
    { amount: 0, label: 'Uang Pas' },
    { amount: 1000, label: '+1rb' },
    { amount: 2000, label: '+2rb' },
    { amount: 5000, label: '+5rb' },
  ],
  [
    { amount: 10000, label: '+10rb' },
    { amount: 20000, label: '+20rb' },
    { amount: 50000, label: '+50rb' },
    { amount: 100000, label: '+100rb' },
  ],
];

const METHODS: { value: cart.PaymentMethod; icon: IconName }[] = [
  { value: 'cash', icon: 'wallet' },
  { value: 'qris', icon: 'qrcode' },
  { value: 'e-wallet', icon: 'globe' },
  { value: 'debit', icon: 'bars' },
];

export function PaymentForm(props: {
  method: cart.PaymentMethod;
  setMethod: (method: cart.PaymentMethod) => void;
  cash: string;
  setCash: (cash: string) => void;
  canDiscount: boolean;
  discount: cart.Discount;
  setDiscount: (discount: cart.Discount) => void;
  sums: ReturnType<typeof cart.totals>;
  isOffline: boolean;
  setIsOffline: (isOffline: boolean) => void;
}) {
  const { method, setMethod, cash, setCash, canDiscount, discount, setDiscount, sums } = props;
  const received = toNumber(cash);
  const diff = received - sums.total;
  const isEnough = received >= sums.total;

  return (
    <View style={{ gap: 12 }}>
      {/* Clean Bill Summary Card */}
      <Card style={styles.billCard}>
        <View style={common.between}>
          <Text style={styles.sectionTitle}>Total Tagihan</Text>
          <View style={styles.methodPill}>
            <Text style={styles.methodPillText}>{PAYMENT_LABELS[method]}</Text>
          </View>
        </View>
        <Text adjustsFontSizeToFit numberOfLines={1} style={styles.totalValue}>
          {rupiah(sums.total)}
        </Text>
        {sums.discount > 0 && (
          <View style={styles.breakdown}>
            <View style={common.between}>
              <Text style={common.muted}>Subtotal</Text>
              <Text style={common.message}>{rupiah(sums.subtotal)}</Text>
            </View>
            <View style={common.between}>
              <Text style={common.muted}>Diskon</Text>
              <Text style={[common.value, { color: colors.success }]}>-{rupiah(sums.discount)}</Text>
            </View>
          </View>
        )}
      </Card>

      {/* Payment Method */}
      <Card style={styles.sectionCard}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>Metode Pembayaran</Text>
        <View style={styles.methodGrid}>
          {METHODS.map(({ value, icon }) => {
            const active = method === value;
            return (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                onPress={() => setMethod(value)}
                style={({ pressed }) => [styles.tile, active && styles.tileOn, pressed && { opacity: 0.85 }]}
              >
                <View style={[styles.tileIcon, active && styles.tileIconOn]}>
                  <Icon name={icon} size={17} color={active ? colors.white : colors.muted} />
                </View>
                <Text style={[styles.tileLabel, active && styles.tileLabelOn]}>{PAYMENT_LABELS[value]}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      {/* Cash Payment Section */}
      {method === 'cash' ? (
        <Card style={styles.sectionCard}>
          <View style={common.between}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>Uang Tunai Diterima</Text>
            {!!cash && (
              <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setCash('')}>
                <Text style={styles.resetText}>Reset</Text>
              </Pressable>
            )}
          </View>

          <View style={[styles.cashBox, !!cash && styles.cashBoxFilled]}>
            <TextInput
              accessibilityLabel="Uang Tunai Diterima"
              keyboardType="number-pad"
              placeholder="Rp0"
              placeholderTextColor={colors.faint}
              value={cash ? rupiah(cash) : ''}
              onChangeText={(text) => setCash(text.replace(/\D/g, ''))}
              style={styles.cashInput}
            />
          </View>

          {/* Neat 4×2 Cash Grid */}
          <View style={styles.billGrid}>
            {BILL_ROWS.map((row, r) => (
              <View key={r} style={styles.billRow}>
                {row.map((item) => {
                  const isExact = item.amount === 0;
                  return (
                    <Pressable
                      key={item.label}
                      accessibilityRole="button"
                      onPress={() => setCash(String(isExact ? Math.ceil(sums.total) : received + item.amount))}
                      style={({ pressed }) => [
                        styles.billCell,
                        isExact && styles.exactCell,
                        pressed && { opacity: 0.78 },
                      ]}
                    >
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        style={[styles.billText, isExact && styles.exactText]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>

          {/* Live Change / Shortage Banner */}
          <View
            style={[
              styles.changeBox,
              received > 0
                ? isEnough
                  ? { backgroundColor: tags.success.bg }
                  : { backgroundColor: tags.warn.bg }
                : { backgroundColor: colors.imageBg },
            ]}
          >
            <Text
              style={[
                styles.changeLabel,
                received > 0 && { color: isEnough ? tags.success.fg : tags.warn.fg },
              ]}
            >
              {received > 0 && !isEnough ? 'Kurang Bayar' : 'Kembalian'}
            </Text>
            <Text
              style={[
                styles.changeValue,
                received > 0
                  ? { color: isEnough ? tags.success.fg : tags.warn.fg }
                  : { color: colors.muted },
              ]}
            >
              {received > 0 && !isEnough ? rupiah(Math.abs(diff)) : rupiah(Math.max(0, diff))}
            </Text>
          </View>
        </Card>
      ) : (
        <AlertInfo
          severity="info"
          icon="info"
          description={`Pastikan pembayaran ${PAYMENT_LABELS[method]} sebesar ${rupiah(sums.total)} sudah diterima sebelum menekan Bayar.`}
        />
      )}

      {/* Optional Discount Section */}
      {canDiscount && (
        <Card style={styles.sectionCard}>
          <View style={common.between}>
            <Text accessibilityRole="header" style={styles.sectionTitle}>Diskon (Opsional)</Text>
            {discount ? (
              <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setDiscount(null)}>
                <Text style={styles.resetText}>Hapus</Text>
              </Pressable>
            ) : (
              <View style={styles.discTypeRow}>
                {(['amount', 'percent'] as const).map((type) => (
                  <Pressable
                    key={type}
                    accessibilityRole="button"
                    onPress={() => setDiscount({ type, value: 0 })}
                    style={({ pressed }) => [styles.discAddPill, pressed && { opacity: 0.75 }]}
                  >
                    <Text style={styles.discAddText}>{type === 'amount' ? 'Diskon Rp' : 'Diskon %'}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          {discount && (
            <>
              <View style={styles.segRow}>
                {(['amount', 'percent'] as const).map((type) => {
                  const active = discount.type === type;
                  return (
                    <Pressable
                      key={type}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: active }}
                      onPress={() => setDiscount({ type, value: 0 })}
                      style={[styles.segBtn, active && styles.segBtnOn]}
                    >
                      <Text style={[styles.segText, active && styles.segTextOn]}>
                        {type === 'amount' ? 'Nominal (Rp)' : 'Persen (%)'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Field
                label={discount.type === 'percent' ? 'Nilai diskon (%)' : 'Nilai diskon (Rp)'}
                keyboardType="number-pad"
                placeholder={discount.type === 'percent' ? '0' : 'Rp0'}
                onChangeText={(text) => {
                  const value = toNumber(text);
                  setDiscount({
                    type: discount.type,
                    value: discount.type === 'percent' ? Math.min(value, 100) : value,
                  });
                }}
                value={
                  discount.value
                    ? discount.type === 'percent'
                      ? String(discount.value)
                      : rupiah(discount.value)
                    : ''
                }
              />
            </>
          )}
        </Card>
      )}

      <SwitchCard
        title="Pesanan Offline"
        description={props.isOffline ? 'Dicatat sebagai pesanan offline' : 'Dicatat sebagai pesanan online'}
        value={props.isOffline}
        onValueChange={props.setIsOffline}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  billCard: {
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 8,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
  },
  methodPill: {
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: radius.full,
    backgroundColor: colors.primary50,
  },
  methodPillText: { fontSize: font.caption, fontWeight: '700', color: colors.primary600 },
  totalValue: { fontSize: 30, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  breakdown: {
    borderTopWidth: 1,
    borderColor: colors.divider,
    paddingTop: 10,
    gap: 4,
  },

  sectionCard: { paddingVertical: 14, paddingHorizontal: 14, gap: 12 },
  sectionTitle: {
    fontSize: font.caption,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },

  methodGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    width: '48.3%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.white,
  },
  tileOn: { borderColor: colors.primary, backgroundColor: colors.primary50 },
  tileIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.imageBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileIconOn: { backgroundColor: colors.primary },
  tileLabel: { fontSize: font.body, fontWeight: '600', color: colors.text, flexShrink: 1 },
  tileLabelOn: { color: colors.primary600, fontWeight: '700' },

  resetText: { fontSize: font.caption, fontWeight: '700', color: colors.danger },
  cashBox: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.xl,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: colors.white,
  },
  cashBoxFilled: { borderColor: colors.primary },
  cashInput: { fontSize: 24, fontWeight: '800', color: colors.text },

  billGrid: { gap: 8 },
  billRow: { flexDirection: 'row', gap: 8 },
  billCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: radius.md,
    backgroundColor: colors.imageBg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  billText: { fontSize: font.caption, fontWeight: '700', color: colors.text },
  exactCell: { backgroundColor: colors.primary, borderColor: colors.primary },
  exactText: { color: colors.white },

  changeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.xl,
  },
  changeLabel: { fontSize: font.label, fontWeight: '600', color: colors.muted },
  changeValue: { fontSize: font.lead, fontWeight: '800' },

  discTypeRow: { flexDirection: 'row', gap: 6 },
  discAddPill: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: radius.full,
    backgroundColor: colors.primary50,
  },
  discAddText: { fontSize: font.caption, fontWeight: '700', color: colors.primary600 },
  segRow: { flexDirection: 'row', gap: 8 },
  segBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: radius.md,
    backgroundColor: colors.imageBg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  segBtnOn: { backgroundColor: colors.primary50, borderColor: colors.primary },
  segText: { fontSize: font.caption, fontWeight: '600', color: colors.muted },
  segTextOn: { color: colors.primary600, fontWeight: '700' },
});
