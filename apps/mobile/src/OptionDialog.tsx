import { useState } from 'react';
import { Modal, ScrollView, Text, View } from 'react-native';

import * as cart from './lib/cart';
import { Button, Chip, styles } from './ui';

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
      <ScrollView contentContainerStyle={[styles.screen, { flex: 0 }]}>
        <Text accessibilityRole="header" style={styles.title}>{props.product.name}</Text>
        {groups.map((group) => (
          <View key={group.id} style={{ gap: 8 }}>
            <Text style={styles.bold}>
              {group.name}{group.is_required ? ' (wajib)' : ''}
            </Text>
            <View style={styles.chips}>
              {group.product_options.map((option) => (
                <Chip
                  key={option.id}
                  label={Number(option.price_delta) ? `${option.name} +${cart.rupiah(option.price_delta)}` : option.name}
                  selected={!!chosen[group.id]?.includes(option.id)}
                  onPress={() =>
                    setChosen((all) => ({ ...all, [group.id]: cart.toggleChoice(group, all[group.id] ?? [], option.id) }))
                  }
                />
              ))}
            </View>
          </View>
        ))}
        <Button
          title={`Tambah · ${cart.rupiah(price)}`}
          disabled={!cart.choicesComplete(groups, chosen)}
          onPress={() => props.onConfirm(options)}
        />
        <Button title="Batal" onPress={props.onClose} />
      </ScrollView>
    </Modal>
  );
}
