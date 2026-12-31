import type { TextInputProps } from 'react-native';

import { rupiah } from '../helpers/format';
import { parseRupiah } from '../helpers/number';
import { Field } from './Field';

/** Rupiah input. Null is empty, which is not the same as Rp0. */
export function MoneyField({
  value,
  onChange,
  ...field
}: Omit<TextInputProps, 'value' | 'onChange'> & {
  label: string;
  error?: string;
  value: number | null;
  onChange: (value: number | null) => void;
}) {
  return (
    <Field
      keyboardType="number-pad"
      maxLength={18}
      placeholder="Rp0"
      {...field}
      value={value === null ? '' : rupiah(value)}
      onChangeText={(text) => onChange(parseRupiah(text))}
    />
  );
}
