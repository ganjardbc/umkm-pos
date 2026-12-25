import type { ReactNode } from 'react';
import { Pressable, Text, View, type StyleProp, type TextStyle } from 'react-native';

import { common } from '../styles/common';
import { ChoiceMark } from './ChoiceMark';

/** A tappable radio row, or a checkbox when `multiple`. The mark sits on the right unless `markFirst`. */
export function ChoiceRow(props: {
  checked: boolean;
  multiple?: boolean;
  markFirst?: boolean;
  onPress: () => void;
  children: ReactNode;
  hint?: string;
  hintStyle?: StyleProp<TextStyle>;
}) {
  const mark = <ChoiceMark on={props.checked} multiple={props.multiple} />;
  return (
    <Pressable
      accessibilityRole={props.multiple ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: props.checked }}
      onPress={props.onPress}
      style={[props.markFirst ? { flexDirection: 'row', alignItems: 'center', gap: 10 } : common.between, { minHeight: 44 }]}
    >
      {props.markFirst && mark}
      <View style={!props.markFirst && { flex: 1 }}>
        <Text style={common.message}>{props.children}</Text>
        {!!props.hint && <Text style={[common.muted, props.hintStyle]}>{props.hint}</Text>}
      </View>
      {!props.markFirst && mark}
    </Pressable>
  );
}
