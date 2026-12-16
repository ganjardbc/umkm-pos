import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';
import * as cart from '../helpers/cart';

export function CartBar({ count, total, disabled }: { count: number; total: number; disabled: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Buka keranjang, ${count} item, ${cart.rupiah(total)}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => router.push('/cart')}
      style={[common.card, styles.bar]}
    >
      <View style={{ gap: 4 }}>
        <Text style={common.muted}>Keranjang Outlet</Text>
        <Text style={common.productName}>
          {count} Item  |  <Text style={!!total && { color: colors.primary }}>{cart.rupiah(total)}</Text>
        </Text>
      </View>
      <View style={common.round}>
        <Text style={common.roundText}>→</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 12, marginHorizontal: 16, marginBottom: 12 },
});
