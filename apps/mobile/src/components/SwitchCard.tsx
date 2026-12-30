import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { common } from '../styles/common';
import { colors, radius } from '../styles/theme';

/** A clean mobile toggle card with a live status dot, subtitle, and native Switch. */
export function SwitchCard(props: {
  title: string;
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: props.value, disabled: props.disabled }}
      disabled={props.disabled}
      onPress={() => props.onValueChange(!props.value)}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.88 }, props.disabled && common.disabled]}
    >
      <View style={{ flex: 1, gap: 3 }}>
        <View style={styles.titleRow}>
          <View style={[styles.dot, { backgroundColor: props.value ? colors.success : colors.faint }]} />
          <Text style={common.productName}>{props.title}</Text>
        </View>
        {!!props.description && <Text style={common.muted}>{props.description}</Text>}
      </View>
      <Switch
        value={props.value}
        disabled={props.disabled}
        onValueChange={props.onValueChange}
        trackColor={{ false: colors.divider, true: colors.primary }}
        thumbColor={colors.white}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: radius.xl,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  dot: { width: 8, height: 8, borderRadius: radius.full },
});
