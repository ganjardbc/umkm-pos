import { Pressable, StyleSheet, Text } from 'react-native';

import { common } from '../styles/common';
import { colors, font, radius } from '../styles/theme';

export function Button(props: { title: string; onPress: () => void; disabled?: boolean; variant?: 'text' | 'outline' | 'secondary' | 'danger'; small?: boolean }) {
  const { variant } = props;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!props.disabled }}
      disabled={props.disabled}
      // Compact look, still a 44pt touch target.
      hitSlop={props.small ? 6 : 2}
      onPress={props.onPress}
      style={({ pressed }) => [
        styles.button,
        props.small && styles.buttonSmall,
        pressed && styles.buttonPressed,
        variant === 'text' && styles.buttonPlain,
        variant === 'outline' && styles.buttonOutline,
        variant === 'secondary' && styles.buttonSecondary,
        variant === 'danger' && styles.buttonDanger,
        props.disabled && common.disabled,
      ]}
    >
      <Text style={[styles.buttonText, props.small && { fontSize: font.label }, variant === 'text' && styles.buttonPlainText, variant === 'outline' && { color: colors.primary }, variant === 'secondary' && { color: colors.muted }, variant === 'danger' && { color: colors.danger }]}>{props.title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center' },
  buttonSmall: { paddingVertical: 7, paddingHorizontal: 12, alignSelf: 'flex-start' },
  buttonPressed: { backgroundColor: colors.primary600 },
  buttonText: { color: colors.white, fontSize: font.body, fontWeight: '600' },
  buttonPlain: { backgroundColor: 'transparent' },
  buttonPlainText: { color: colors.muted },
  buttonOutline: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.primary },
  buttonSecondary: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  buttonDanger: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.danger },
});
