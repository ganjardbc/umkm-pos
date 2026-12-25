import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type AccessibilityState, type StyleProp, type ViewStyle } from 'react-native';

import { common } from '../styles/common';

/** A button when `onPress` is given. `style` overrides the padding, gap and layout. */
export function Card(props: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityState?: AccessibilityState;
}) {
  const style = [common.card, styles.body, props.style];
  if (!props.onPress) return <View style={style}>{props.children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={props.accessibilityState}
      disabled={props.disabled}
      onPress={props.onPress}
      style={style}
    >
      {props.children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { paddingVertical: 16, gap: 12 },
});
