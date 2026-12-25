import { TextInput, type TextInputProps } from 'react-native';

import { common } from '../styles/common';
import { colors } from '../styles/theme';

/** Search box of a list. `label` is what a screen reader says. */
export function SearchInput({ label, ...input }: TextInputProps & { label: string }) {
  return <TextInput {...input} accessibilityLabel={label} style={[common.input, { backgroundColor: colors.white }]} />;
}
