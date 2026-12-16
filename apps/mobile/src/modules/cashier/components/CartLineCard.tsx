import { Pressable, Text, View } from 'react-native';

import { Card } from '../../../components/Card';
import { InfoRow } from '../../../components/InfoRow';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';
import * as cart from '../helpers/cart';

export function CartLineCard({ line: l, onQty }: { line: cart.Line; onQty: (qty: number) => void }) {
  return (
    <Card>
      <View style={common.between}>
        <Text style={[common.productName, { flex: 1 }]}>{l.name}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Hapus ${l.name}`} hitSlop={12} onPress={() => onQty(0)}>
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
          <Pressable accessibilityRole="button" accessibilityLabel={`Kurangi ${l.name}`} onPress={() => onQty(l.qty - 1)} style={common.round}>
            <Text style={common.roundText}>−</Text>
          </Pressable>
          <Text style={[common.productName, { minWidth: 28, textAlign: 'center' }]}>{l.qty}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`Tambah ${l.name}`} onPress={() => onQty(l.qty + 1)} style={common.round}>
            <Text style={common.roundText}>+</Text>
          </Pressable>
        </View>
      </View>
      <View style={common.divided}>
        <InfoRow label="Subtotal" value={cart.rupiah(l.unitPrice * l.qty)} labelStyle={common.message} valueStyle={common.productName} />
      </View>
    </Card>
  );
}
