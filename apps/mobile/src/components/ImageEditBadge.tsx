import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { common } from '../styles/common';
import { colors } from '../styles/theme';
import { Icon } from './Icon';

/** Image with a camera button on its bottom right corner. Without `onPress` only the image shows. */
export function ImageEditBadge(props: { children: ReactNode; label: string; busy: boolean; onPress?: () => void }) {
  return (
    <View>
      {props.children}
      {props.onPress && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={props.label}
          accessibilityState={{ disabled: props.busy, busy: props.busy }}
          disabled={props.busy}
          // Small on screen, still a 44pt touch target.
          hitSlop={8}
          onPress={props.onPress}
          style={[common.round, styles.badge]}
        >
          {props.busy ? <ActivityIndicator size="small" color={colors.primary} /> : <Icon name="camera" size={13} color={colors.primary} />}
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { position: 'absolute', right: -4, bottom: -4, width: 28, height: 28 },
});
