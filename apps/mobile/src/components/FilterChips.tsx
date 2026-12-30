import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { colors, font, radius } from '../styles/theme';

/** One choice out of a row of pills; the selected one is filled. */
export function FilterChips<T extends string | number>(props: {
  items: { value: T; label: string }[];
  selected: T;
  onSelect: (value: T) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ gap: 8 }}>
      {props.items.map((item) => {
        const on = props.selected === item.value;
        return (
          <Pressable
            key={item.value}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            // 36 high on screen, still a 44pt touch target.
            hitSlop={4}
            onPress={() => props.onSelect(item.value)}
            style={[styles.chip, on && styles.chipOn]}
          >
            <Text style={[styles.label, on && styles.labelOn]}>{item.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.white,
  },
  chipOn: { borderColor: colors.primary, backgroundColor: colors.primary50 },
  label: { fontSize: font.label, fontWeight: '600', color: colors.muted },
  labelOn: { color: colors.primary600 },
});
