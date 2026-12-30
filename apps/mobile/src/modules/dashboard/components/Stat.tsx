import { Text, View } from 'react-native';

import { common } from '../../../styles/common';

export function Stat({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <View style={[common.card, common.gridCard, { minWidth: '45%', maxWidth: '100%' }]}>
      <Text style={common.muted}>{label}</Text>
      <Text style={[common.bold, { color }]}>{value}</Text>
    </View>
  );
}
