import { StyleSheet, Text } from 'react-native';

import { colors, font } from '../styles/theme';

export function PageTitle({ title }: { title: string }) {
  return <Text accessibilityRole="header" style={styles.title}>{title}</Text>;
}

const styles = StyleSheet.create({
  title: { fontSize: font.heading, fontWeight: '700', color: colors.text },
});
