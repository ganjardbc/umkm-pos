import { Pressable, Text, View } from 'react-native';

import { ChoiceMark } from '../../../components/ChoiceMark';
import { dateTime, rupiah } from '../../../helpers/format';
import { common } from '../../../styles/common';
import type { Spending } from '../services/api';

/** Checklist of recorded stock spending. */
export function SpendingPicker(props: { entries: Spending[]; selected: string[]; onChange: (ids: string[]) => void }) {
  return (
    <View>
      {props.entries.map((entry) => {
        const on = props.selected.includes(entry.id);
        return (
          <Pressable
            key={entry.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            onPress={() => props.onChange(on ? props.selected.filter((id) => id !== entry.id) : [...props.selected, entry.id])}
            style={[common.between, { minHeight: 52, paddingVertical: 6 }]}
          >
            <ChoiceMark multiple on={on} />
            <View style={{ flex: 1 }}>
              <Text style={common.productName}>{entry.wallet_name}</Text>
              <Text style={common.muted}>
                {dateTime(entry.occurred_at)}
                {entry.note ? ` · ${entry.note}` : ''}
              </Text>
            </View>
            <Text style={common.value}>{rupiah(entry.amount)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
