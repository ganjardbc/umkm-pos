import { Pressable, ScrollView } from 'react-native';

import { Tag } from './Tag';

export function FilterChips<T extends string | number>(props: {
  items: { value: T; label: string }[];
  selected: T;
  onSelect: (value: T) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ gap: 8 }}>
      {props.items.map((item) => (
        <Pressable
          key={item.value}
          accessibilityRole="button"
          accessibilityState={{ selected: props.selected === item.value }}
          hitSlop={8}
          onPress={() => props.onSelect(item.value)}
        >
          <Tag label={item.label} severity={props.selected === item.value ? 'success' : 'secondary'} />
        </Pressable>
      ))}
    </ScrollView>
  );
}
