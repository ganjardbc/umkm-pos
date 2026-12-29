import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { common } from '../styles/common';
import { colors, font, radius } from '../styles/theme';

/**
 * Reusable − / + quantity stepper.
 * Pass `onChangeText` to make the center value an editable numeric input (e.g. Stock Opname);
 * omit it for a static count display (e.g. Cart).
 */
export function QtyStepper(props: {
  value: number | string;
  onDecrement: () => void;
  onIncrement: () => void;
  onChangeText?: (digits: string) => void;
  placeholder?: string;
  maxLength?: number;
  disableDecrement?: boolean;
  disableIncrement?: boolean;
  decrementLabel?: string;
  incrementLabel?: string;
  inputLabel?: string;
}) {
  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={props.decrementLabel ?? 'Kurangi'}
        accessibilityState={{ disabled: !!props.disableDecrement }}
        disabled={props.disableDecrement}
        hitSlop={7}
        onPress={props.onDecrement}
        style={({ pressed }) => [
          styles.btn,
          pressed && styles.btnPressed,
          props.disableDecrement && common.disabled,
        ]}
      >
        <Text style={styles.btnText}>−</Text>
      </Pressable>

      {props.onChangeText ? (
        <TextInput
          accessibilityLabel={props.inputLabel ?? 'Jumlah'}
          keyboardType="number-pad"
          maxLength={props.maxLength ?? 6}
          onChangeText={(text) => props.onChangeText?.(text.replace(/\D/g, ''))}
          placeholder={props.placeholder ?? '-'}
          placeholderTextColor={colors.faint}
          style={styles.input}
          value={String(props.value)}
        />
      ) : (
        <Text style={styles.valueText}>{props.value}</Text>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={props.incrementLabel ?? 'Tambah'}
        accessibilityState={{ disabled: !!props.disableIncrement }}
        disabled={props.disableIncrement}
        hitSlop={7}
        onPress={props.onIncrement}
        style={({ pressed }) => [
          styles.btn,
          styles.btnPlus,
          pressed && styles.btnPlusPressed,
          props.disableIncrement && common.disabled,
        ]}
      >
        <Text style={[styles.btnText, { color: colors.white }]}>+</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  btn: {
    width: 30,
    height: 30,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPressed: { backgroundColor: colors.imageBg },
  btnPlus: { backgroundColor: colors.primary, borderColor: colors.primary },
  btnPlusPressed: { backgroundColor: colors.primary600, borderColor: colors.primary600 },
  btnText: { fontSize: font.lead, fontWeight: '700', color: colors.text, lineHeight: 20 },
  valueText: { fontSize: font.body, fontWeight: '700', color: colors.text, minWidth: 26, textAlign: 'center' },
  input: {
    minWidth: 34,
    paddingVertical: 4,
    paddingHorizontal: 4,
    textAlign: 'center',
    fontSize: font.lead,
    fontWeight: '700',
    color: colors.text,
  },
});
