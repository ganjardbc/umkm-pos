import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { rupiah } from '../../../helpers/format';
import { Card } from '../../../components/Card';
import { InfoRow } from '../../../components/InfoRow';
import { common } from '../../../styles/common';
import { colors, font, radius } from '../../../styles/theme';
import * as cart from '../helpers/cart';

export function CartLineCard(props: {
  line: cart.Line;
  /** The product's stock is used up, across all of its lines. */
  full: boolean;
  onQty: (qty: number) => void;
  onNote: (note: string) => void;
}) {
  const { line: l, full, onQty, onNote } = props;
  return (
    <Card>
      <View style={styles.head}>
        {!!l.thumbnail && <Image accessibilityIgnoresInvertColors source={{ uri: l.thumbnail }} style={styles.image} />}
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={common.productName}>{l.name}</Text>
          {!!l.category && <Text style={common.muted}>{l.category}</Text>}
          {l.options.map((o) => (
            <Text key={o.option_id} style={common.muted}>
              {o.group_name}: {o.name}
              {o.price_delta > 0 ? ` (+${rupiah(o.price_delta)})` : ''}
            </Text>
          ))}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={`Hapus ${l.name}`} hitSlop={12} onPress={() => onQty(0)}>
          <Text style={{ color: colors.danger }}>Hapus</Text>
        </Pressable>
      </View>
      <View style={common.between}>
        <Text style={[common.productName, { color: colors.primary }]}>{rupiah(l.unitPrice)}</Text>
        <View style={[common.line, { gap: 8 }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Kurangi ${l.name}`} onPress={() => onQty(l.qty - 1)} hitSlop={7} style={[common.round, styles.step]}>
            <Text style={[common.roundText, styles.stepText]}>−</Text>
          </Pressable>
          <Text style={[common.productName, { minWidth: 28, textAlign: 'center' }]}>{l.qty}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Tambah ${l.name}`}
            accessibilityState={{ disabled: full }}
            disabled={full}
            onPress={() => onQty(l.qty + 1)}
            hitSlop={7}
            style={[common.round, styles.step, full && common.disabled]}
          >
            <Text style={[common.roundText, styles.stepText]}>+</Text>
          </Pressable>
        </View>
      </View>
      <View style={common.divided}>
        <InfoRow label="Subtotal" value={rupiah(l.unitPrice * l.qty)} labelStyle={common.message} valueStyle={common.productName} />
      </View>
      <TextInput
        accessibilityLabel={`Catatan untuk ${l.name}`}
        maxLength={255}
        multiline
        onChangeText={onNote}
        placeholder="Catatan untuk item ini..."
        placeholderTextColor={colors.faint}
        style={[common.input, styles.note]}
        value={l.note ?? ''}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  // Smaller than common.round; hitSlop keeps the 44pt touch target.
  step: { width: 30, height: 30 },
  stepText: { fontSize: font.lead },
  head: { flexDirection: 'row', gap: 12 },
  image: { width: 56, height: 56, borderRadius: radius.md },
  note: { padding: 10, minHeight: 56, textAlignVertical: 'top' },
});
