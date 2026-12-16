import { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';

import * as cart from '../helpers/cart';
import { colors, radius } from '../../../styles/theme';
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
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={props.onClose}>
      <ScrollView contentContainerStyle={[common.screen, { flex: 0 }]}>
        <Text accessibilityRole="header" style={common.title}>{props.product.name}</Text>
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
                <Pressable
                  key={option.id}
                  accessibilityRole={group.allow_multiple ? 'checkbox' : 'radio'}
                  accessibilityState={{ checked: on }}
                  onPress={() =>
                    setChosen((all) => ({ ...all, [group.id]: cart.toggleChoice(group, all[group.id] ?? [], option.id) }))
                  }
                  style={[common.between, { minHeight: 44 }]}
                >
                  <Text style={[common.message, { flex: 1 }]}>
                    {option.name}
                    {Number(option.price_delta) > 0 && <Text style={common.muted}>  +{cart.rupiah(option.price_delta)}</Text>}
                  </Text>
                  <View
                    style={{
                      width: 20,
                      height: 20,
                      borderRadius: group.allow_multiple ? radius.md - 2 : radius.full,
                      borderWidth: on && !group.allow_multiple ? 6 : 1,
                      borderColor: on ? colors.primary : colors.border,
                      backgroundColor: on && group.allow_multiple ? colors.primary : colors.white,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {on && group.allow_multiple && <Text style={{ color: colors.white, fontSize: 12 }}>✓</Text>}
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
        <Text style={common.price}>{cart.rupiah(price)}</Text>
        <Button
          title="Tambah ke Keranjang"
          disabled={!cart.choicesComplete(groups, chosen)}
          onPress={() => props.onConfirm(options)}
        />
        <Button title="Batal" variant="text" onPress={props.onClose} />
      </ScrollView>
    </Modal>
  );
}
