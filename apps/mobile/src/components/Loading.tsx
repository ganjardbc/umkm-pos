import { ActivityIndicator, StyleSheet, View, Text, type StyleProp, type ViewStyle } from 'react-native';

import { common } from '../styles/common';
import { colors } from '../styles/theme';

/** The one loading indicator for data being read. */
export function Loading({ label = 'Memuat...', style }: { label?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={[styles.box, style]}>
      <ActivityIndicator color={colors.primary} />
      <Text style={common.muted}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', gap: 8, padding: 8 },
});
