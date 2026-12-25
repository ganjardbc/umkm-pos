import { useState } from 'react';
import { Text, View } from 'react-native';

import { ChoiceRow } from '../../../components/ChoiceRow';
import { Sheet } from '../../../components/Sheet';
import { rupiah } from '../../../helpers/format';
import * as cart from '../helpers/cart';
import { Button } from '../../../components/Button';
import { common } from '../../../styles/common';

/** Mount only while a product is being configured, so choices start fresh each time. */
export function OptionDialog(props: {
  product: cart.Product;
  onConfirm: (options: cart.Option[]) => void;
  onClose: () => void;
}) {
  const groups = props.product.product_option_groups ?? [];
  const [chosen, setChosen] = useState(() => cart.defaultChoices(groups));
  const options = cart.chosenOptions(groups, chosen);
  const price = options.reduce((sum, o) => sum + o.price_delta, Number(props.product.price));

  return (
    <Sheet title={props.product.name} onClose={props.onClose}>
      {groups.map((group) => (
        <View key={group.id} style={{ gap: 4 }}>
          <View style={common.between}>
            <Text style={common.productName}>{group.name}</Text>
            <Text style={common.muted}>
              {group.is_required ? 'Wajib' : 'Opsional'}{group.allow_multiple ? ', boleh banyak' : ''}
            </Text>
          </View>
          {group.product_options.map((option) => {
            const on = !!chosen[group.id]?.includes(option.id);
            return (
              <ChoiceRow
                key={option.id}
                checked={on}
                multiple={group.allow_multiple}
                onPress={() =>
                  setChosen((all) => ({ ...all, [group.id]: cart.toggleChoice(group, all[group.id] ?? [], option.id) }))
                }
              >
                {option.name}
                {Number(option.price_delta) > 0 && <Text style={common.muted}>  +{rupiah(option.price_delta)}</Text>}
              </ChoiceRow>
            );
          })}
        </View>
      ))}
      <Text style={common.price}>{rupiah(price)}</Text>
      <Button
        title="Tambah ke Keranjang"
        disabled={!cart.choicesComplete(groups, chosen)}
        onPress={() => props.onConfirm(options)}
      />
      <Button title="Batal" variant="text" onPress={props.onClose} />
    </Sheet>
  );
}
