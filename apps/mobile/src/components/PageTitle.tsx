import { StyleSheet, Text, View } from 'react-native';

import { colors, font, radius } from '../styles/theme';

/** `badge` is a short count beside the title, e.g. "3 item". */
export function PageTitle({ title, badge }: { title: string; badge?: string }) {
  if (!badge) return <Text accessibilityRole="header" style={styles.title}>{title}</Text>;
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={`${title}, ${badge}`} style={styles.row}>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.badge}>
        <Text style={styles.badgeText}>{badge}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontSize: font.heading, fontWeight: '700', color: colors.text },
  badge: { paddingVertical: 4, paddingHorizontal: 11, borderRadius: radius.full, backgroundColor: colors.primary },
  badgeText: { fontSize: font.label, fontWeight: '700', fontVariant: ['tabular-nums'], color: colors.white },
});
