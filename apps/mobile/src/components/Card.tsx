import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { common } from '../styles/common';

export function Card({ children }: { children: ReactNode }) {
  return <View style={[common.card, styles.body]}>{children}</View>;
}

const styles = StyleSheet.create({
  body: { paddingVertical: 16, gap: 12 },
});
