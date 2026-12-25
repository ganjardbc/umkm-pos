import { Text, View, type StyleProp, type TextStyle } from 'react-native';

import { common } from '../styles/common';

/** Label on the left, value on the right. */
export function InfoRow(props: { label: string; value: string; labelStyle?: StyleProp<TextStyle>; valueStyle?: StyleProp<TextStyle> }) {
  return (
    <View style={common.between}>
      <Text numberOfLines={1} style={[props.labelStyle ?? common.muted, { flex: 1 }]}>{props.label}</Text>
      <Text style={props.valueStyle ?? common.value}>{props.value}</Text>
    </View>
  );
}
