import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { common } from '../styles/common';
import { colors, font, radius } from '../styles/theme';
import { Icon, type IconName } from './Icon';

export type ButtonVariant = 'text' | 'outline' | 'secondary' | 'danger';

const textColor = (variant?: ButtonVariant) => {
  if (variant === 'outline') return colors.primary;
  if (variant === 'danger') return colors.danger;
  if (variant === 'text' || variant === 'secondary') return colors.muted;
  return colors.white;
};

export function Button(props: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: ButtonVariant;
  small?: boolean;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}) {
  const { variant } = props;
  const fg = textColor(variant);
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
        pressed && variant && variant !== 'text' && styles.buttonSubtlePressed,
        props.style,
        props.disabled && common.disabled,
      ]}
    >
      {props.icon && <Icon name={props.icon} size={props.small ? 13 : 15} color={fg} />}
      <Text style={[styles.buttonText, props.small && { fontSize: font.label }, { color: fg }]}>{props.title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonSmall: { paddingVertical: 7, paddingHorizontal: 12, alignSelf: 'flex-start', gap: 6 },
  buttonPressed: { backgroundColor: colors.primary600 },
  buttonSubtlePressed: { opacity: 0.78 },
  buttonText: { color: colors.white, fontSize: font.body, fontWeight: '600' },
  buttonPlain: { backgroundColor: 'transparent' },
  buttonOutline: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.primary },
  buttonSecondary: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border },
  buttonDanger: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.danger },
});
