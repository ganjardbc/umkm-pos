import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { common } from '../styles/common';
import { colors, font, radius, tags } from '../styles/theme';
import { Icon } from './Icon';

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
  /** The next − removes the item: shows a red bin instead of a minus. */
  removes?: boolean;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const shown = useRef(props.value);

  // The number pops when it changes, so a tap is seen without looking at the total.
  useEffect(() => {
    if (shown.current === props.value) return;
    shown.current = props.value;
    AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (reduced) return;
      scale.setValue(1.3);
      Animated.spring(scale, { toValue: 1, friction: 5, tension: 160, useNativeDriver: true }).start();
    });
  }, [props.value, scale]);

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
          props.removes && styles.btnRemove,
          pressed && styles.btnPressed,
          props.disableDecrement && common.disabled,
        ]}
      >
        <Icon name={props.removes ? 'trash' : 'minus'} size={13} color={props.removes ? tags.danger.fg : colors.primary} />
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
        <Animated.Text style={[styles.valueText, { transform: [{ scale }] }]}>{props.value}</Animated.Text>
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
          pressed && styles.btnPressed,
          props.disableIncrement && common.disabled,
        ]}
      >
        <Icon name="plus" size={13} color={colors.white} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.primary50,
  },
  btn: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnRemove: { backgroundColor: tags.danger.bg },
  btnPlus: { backgroundColor: colors.primary },
  btnPressed: { opacity: 0.8, transform: [{ scale: 0.9 }] },
  valueText: {
    minWidth: 40,
    textAlign: 'center',
    fontSize: font.lead,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    color: colors.primary600,
  },
  input: {
    minWidth: 48,
    paddingVertical: 4,
    paddingHorizontal: 4,
    textAlign: 'center',
    fontSize: font.lead,
    fontWeight: '800',
    color: colors.primary600,
  },
});
