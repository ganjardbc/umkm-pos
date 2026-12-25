import type { ReactNode } from 'react';
import { Pressable, Text, View, type StyleProp, type TextStyle } from 'react-native';

import { common } from '../styles/common';
import { ChoiceMark } from './ChoiceMark';

/** A tappable radio row, or a checkbox when `multiple`. */
export function ChoiceRow(props: {
  checked: boolean;
  multiple?: boolean;
  onPress: () => void;
  children: ReactNode;
  hint?: string;
  hintStyle?: StyleProp<TextStyle>;
}) {
  return (
    <Pressable
      accessibilityRole={props.multiple ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: props.checked }}
      onPress={props.onPress}
      style={[common.between, { minHeight: 44 }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={common.message}>{props.children}</Text>
        {!!props.hint && <Text style={[common.muted, props.hintStyle]}>{props.hint}</Text>}
      </View>
      <ChoiceMark on={props.checked} multiple={props.multiple} />
    </Pressable>
  );
}
