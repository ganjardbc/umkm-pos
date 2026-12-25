import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from '../../../components/Icon';
import { rupiah } from '../../../helpers/format';
import { common } from '../../../styles/common';
import { colors, radius } from '../../../styles/theme';

// Same layout as the trigger card of the merchant web's Cart.vue.
export function CartBar({ count, total, disabled }: { count: number; total: number; disabled: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Buka keranjang, ${count} item, ${rupiah(total)}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => router.push('/cart')}
      style={[common.card, styles.bar]}
    >
      <View style={styles.cart}>
        <Icon name="cart" size={18} color={colors.primary} />
      </View>
      <View style={styles.info}>
        <Text style={common.muted}>Keranjang Outlet</Text>
        <View style={styles.sums}>
          <Text style={common.productName}>{count} Item</Text>
          <View style={styles.divider} />
          <Text style={[common.productName, !!total && { color: colors.primary }]}>{rupiah(total)}</Text>
        </View>
      </View>
      <View style={[styles.open, disabled && common.disabled]}>
        <Icon name="arrowRight" size={16} color={colors.muted} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 12, marginHorizontal: 16, marginBottom: 12 },
  cart: { width: 40, height: 40, borderRadius: radius.full, backgroundColor: colors.primary50, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, gap: 4 },
  sums: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  divider: { width: 1, alignSelf: 'stretch', backgroundColor: colors.divider },
  open: { width: 40, height: 40, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
});
