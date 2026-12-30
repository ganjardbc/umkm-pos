import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Icon } from '../../../components/Icon';
import { Sheet } from '../../../components/Sheet';
import { rupiah } from '../../../helpers/format';
import { colors, font, radius, tags } from '../../../styles/theme';
import * as cart from '../helpers/cart';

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
    <Sheet
      title={props.product.name}
      subtitle={`Harga dasar ${rupiah(props.product.price)}`}
      onClose={props.onClose}
      footer={
        <>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total Harga</Text>
            <Text style={styles.totalValue}>{rupiah(price)}</Text>
          </View>
          <View style={styles.btnRow}>
            <Button title="Batal" variant="secondary" onPress={props.onClose} style={styles.flexBtn} />
            <Button
              title="Tambah"
              disabled={!cart.choicesComplete(groups, chosen)}
              onPress={() => props.onConfirm(options)}
              style={styles.flexBtn}
            />
          </View>
        </>
      }
    >
      {groups.map((group) => (
        <View key={group.id} style={styles.group}>
          <View style={styles.groupHead}>
            <Text style={styles.groupName}>{group.name}</Text>
            <View style={styles.badges}>
              <View style={[styles.badge, group.is_required ? styles.badgeRequired : styles.badgeOptional]}>
                <Text style={[styles.badgeText, { color: group.is_required ? tags.warn.fg : colors.muted }]}>
                  {group.is_required ? 'Wajib' : 'Opsional'}
                </Text>
              </View>
              {group.allow_multiple && (
                <View style={[styles.badge, styles.badgeOptional]}>
                  <Text style={[styles.badgeText, { color: colors.muted }]}>Pilih banyak</Text>
                </View>
              )}
            </View>
          </View>

          <View style={styles.optionList}>
            {group.product_options.map((option) => {
              const active = !!chosen[group.id]?.includes(option.id);
              const delta = Number(option.price_delta);
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole={group.allow_multiple ? 'checkbox' : 'radio'}
                  accessibilityState={{ checked: active }}
                  onPress={() =>
                    setChosen((all) => ({ ...all, [group.id]: cart.toggleChoice(group, all[group.id] ?? [], option.id) }))
                  }
                  style={({ pressed }) => [
                    styles.itemCard,
                    active && styles.itemCardActive,
                    pressed && !active && styles.itemCardPressed,
                  ]}
                >
                  <View
                    style={[
                      styles.mark,
                      group.allow_multiple ? styles.markSquare : styles.markRound,
                      active && styles.markActive,
                    ]}
                  >
                    {active && <Icon name="check" size={11} color={colors.white} />}
                  </View>
                  <Text style={[styles.optionName, active && styles.optionNameActive]} numberOfLines={2}>
                    {option.name}
                  </Text>
                  {delta > 0 && (
                    <Text style={[styles.optionDelta, active && { color: colors.primary }]}>
                      +{rupiah(delta)}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  groupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 2,
  },
  groupName: { flex: 1, fontSize: font.body, fontWeight: '700', color: colors.text },
  badges: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  badge: { paddingVertical: 2, paddingHorizontal: 8, borderRadius: radius.full },
  badgeRequired: { backgroundColor: tags.warn.bg },
  badgeOptional: { backgroundColor: colors.imageBg },
  badgeText: { fontSize: 11, fontWeight: '700' },

  optionList: { gap: 8 },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.xl,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  itemCardActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary25,
  },
  itemCardPressed: { backgroundColor: colors.imageBg },

  mark: {
    width: 22,
    height: 22,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markRound: { borderRadius: radius.full },
  markSquare: { borderRadius: radius.md },
  markActive: { borderColor: colors.primary, backgroundColor: colors.primary },

  optionName: { flex: 1, fontSize: font.body, fontWeight: '600', color: colors.text },
  optionNameActive: { color: colors.primary, fontWeight: '700' },
  optionDelta: { fontSize: font.label, fontWeight: '600', color: colors.muted },

  totalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  totalLabel: { fontSize: font.label, fontWeight: '600', color: colors.muted },
  totalValue: { fontSize: font.title, fontWeight: '800', color: colors.text },
  btnRow: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
});
