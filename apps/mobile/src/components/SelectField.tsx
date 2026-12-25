import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { common } from '../styles/common';
import { colors } from '../styles/theme';
import { Icon } from './Icon';
import { PickerModal } from './PickerModal';

/** Looks like a form field, opens the picker sheet: the web's Select. */
export function SelectField(props: {
  /** Names the field and the sheet. */
  title: string;
  /** Hide the title above the field, as on a filter bar. */
  hideLabel?: boolean;
  items: { id: string; label: string }[];
  value: string;
  placeholder?: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const chosen = props.items.find((item) => item.id === props.value)?.label;
  return (
    <View style={{ gap: 8 }}>
      {!props.hideLabel && <Text style={common.label}>{props.title}</Text>}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${props.title}: ${chosen ?? 'belum dipilih'}`}
        onPress={() => setOpen(true)}
        style={[common.input, common.between, { backgroundColor: colors.white }]}
      >
        <Text style={chosen ? common.message : common.placeholder}>{chosen ?? props.placeholder}</Text>
        <Icon name="chevronDown" size={12} color={colors.muted} />
      </Pressable>
      {open && (
        <PickerModal
          title={props.title}
          items={props.items}
          selected={props.value}
          confirmTitle="Terapkan"
          onClose={() => setOpen(false)}
          onPick={(id) => {
            props.onChange(id);
            setOpen(false);
          }}
        />
      )}
    </View>
  );
}
