import { Text, View } from 'react-native';

import { colors, radius } from '../styles/theme';

/** Radio circle, or a checkbox when `multiple`. The row around it carries the accessibility state. */
export function ChoiceMark({ on, multiple }: { on: boolean; multiple?: boolean }) {
  return (
    <View
      style={{
        width: 20,
        height: 20,
        borderRadius: multiple ? radius.md - 2 : radius.full,
        borderWidth: on && !multiple ? 6 : 1,
        borderColor: on ? colors.primary : colors.border,
        backgroundColor: on && multiple ? colors.primary : colors.white,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {on && multiple && <Text style={{ color: colors.white, fontSize: 12 }}>✓</Text>}
    </View>
  );
}
