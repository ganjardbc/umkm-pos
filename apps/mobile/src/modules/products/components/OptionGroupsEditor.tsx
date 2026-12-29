import { Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { ChoiceRow } from '../../../components/ChoiceRow';
import { Field } from '../../../components/Field';
import { common } from '../../../styles/common';
import { parseAmount, type OptionGroup } from '../helpers/form';

export function OptionGroupsEditor(props: { groups: OptionGroup[]; onChange: (groups: OptionGroup[]) => void }) {
  const set = (i: number, change: Partial<OptionGroup>) => props.onChange(props.groups.map((g, n) => (n === i ? { ...g, ...change } : g)));

  return (
    <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={common.bold}>Opsi Produk</Text>
      {props.groups.map((group, i) => (
        // Rows are only added at the end or removed, and every input is controlled, so the index is a safe key.
        <Card key={i}>
          <Field label="Nama grup, contoh: Ukuran" maxLength={80} value={group.name} onChangeText={(name) => set(i, { name })} />
          <ChoiceRow multiple checked={group.is_required} onPress={() => set(i, { is_required: !group.is_required })}>Wajib dipilih</ChoiceRow>
          <ChoiceRow multiple checked={group.allow_multiple} onPress={() => set(i, { allow_multiple: !group.allow_multiple })}>Boleh pilih lebih dari satu</ChoiceRow>
          {group.options.map((option, n) => {
            const change = (next: Partial<typeof option>) => set(i, { options: group.options.map((o, k) => (k === n ? { ...o, ...next } : o)) });
            return (
              <View key={n} style={[{ gap: 8 }, common.divided]}>
                <Field label={`Opsi ${n + 1}`} maxLength={80} value={option.name} onChangeText={(name) => change({ name })} />
                <Field label="Tambahan harga" keyboardType="number-pad" maxLength={9} value={option.price_delta ? String(option.price_delta) : ''} placeholder="0" onChangeText={(text) => change({ price_delta: parseAmount(text) ?? 0 })} />
                <Button small title="Hapus opsi" variant="text" onPress={() => set(i, { options: group.options.filter((_, k) => k !== n) })} />
              </View>
            );
          })}
          <Button small title="+ Tambah Opsi" variant="secondary" onPress={() => set(i, { options: [...group.options, { name: '', price_delta: 0 }] })} />
          <Button small title="Hapus grup" variant="danger" onPress={() => props.onChange(props.groups.filter((_, n) => n !== i))} />
        </Card>
      ))}
      <Button
        title="+ Tambah Grup Opsi"
        variant="outline"
        onPress={() => props.onChange([...props.groups, { name: '', is_required: false, allow_multiple: false, options: [{ name: '', price_delta: 0 }] }])}
      />
    </View>
  );
}
