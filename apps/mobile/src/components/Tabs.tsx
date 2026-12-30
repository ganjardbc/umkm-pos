import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, font } from '../styles/theme';

/** Switches between views of one page, like the web's PrimeVue tabs. To filter a list, use FilterChips. */
export function Tabs<T extends string>(props: {
  items: { value: T; label: string }[];
  selected: T;
  onSelect: (value: T) => void;
}) {
  return (
    <View accessibilityRole="tablist" style={styles.list}>
      {props.items.map((item) => {
        const on = props.selected === item.value;
        return (
          <Pressable
            key={item.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => props.onSelect(item.value)}
            style={[styles.tab, on && styles.tabOn]}
          >
            <Text style={[styles.label, on && styles.labelOn]}>{item.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { flexDirection: 'row', borderBottomWidth: 1, borderColor: colors.divider },
  // The underline covers the list's divider.
  tab: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, marginBottom: -1, borderBottomWidth: 2, borderColor: 'transparent' },
  tabOn: { borderColor: colors.primary },
  label: { fontSize: font.body, fontWeight: '600', color: colors.muted },
  labelOn: { color: colors.primary },
});
