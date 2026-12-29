import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Card } from '../../../components/Card';
import { Icon } from '../../../components/Icon';
import { rupiah } from '../../../helpers/format';
import { toNumber } from '../../../helpers/number';
import { colors, font, radius, tags } from '../../../styles/theme';

const PRESETS = [
  { label: 'Rp0', value: 0 },
  { label: 'Rp100rb', value: 100000 },
  { label: 'Rp200rb', value: 200000 },
  { label: 'Rp500rb', value: 500000 },
];

/** Shared opening-cash hero + input card used on both Cashier (ShiftGate) and Shift screens. */
export function OpeningCashCard({
  outletName,
  value,
  suggested,
  onChange,
  hideHero,
}: {
  outletName?: string;
  value: string;
  suggested: number | null;
  onChange: (digits: string) => void;
  hideHero?: boolean;
}) {
  const currentVal = value === '' ? null : toNumber(value);
  const suggestedRounded = suggested && suggested > 0 ? Math.round(suggested) : 0;
  const diffFromSuggested =
    suggestedRounded > 0 && currentVal !== null ? currentVal - suggestedRounded : 0;

  return (
    <View style={styles.wrap}>
      {!hideHero && (
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={styles.heroText}>
              <Text accessibilityRole="header" style={styles.heroTitle}>Kasir Belum Dibuka</Text>
              <Text style={styles.heroDesc}>
                Masukkan saldo kas awal di laci untuk mulai melayani transaksi.
              </Text>
            </View>
            <View style={styles.iconCircle}>
              <Icon name="wallet" size={22} color={colors.primary} />
            </View>
          </View>
          {!!outletName && (
            <View style={styles.outletPill}>
              <Icon name="shop" size={12} color={colors.muted} />
              <Text style={styles.outletText}>{outletName}</Text>
            </View>
          )}
        </View>
      )}

      <Card style={styles.inputCard}>
        <View style={styles.inputHead}>
          <Text style={styles.inputLabel}>Kas Awal di Laci</Text>
          {value !== '' && (
            <Pressable hitSlop={8} onPress={() => onChange('')}>
              <Text style={styles.resetText}>Reset</Text>
            </Pressable>
          )}
        </View>

        <TextInput
          accessibilityLabel="Kas awal di laci"
          keyboardType="number-pad"
          placeholder="Rp0"
          placeholderTextColor={colors.faint}
          value={value !== '' ? rupiah(value) : ''}
          onChangeText={(text) => onChange(text.replace(/\D/g, ''))}
          style={styles.amountInput}
        />

        <View style={styles.presets}>
          {suggestedRounded > 0 && (
            <Pressable
              accessibilityRole="button"
              onPress={() => onChange(String(suggestedRounded))}
              style={({ pressed }) => [
                styles.presetChip,
                styles.presetSuggested,
                currentVal === suggestedRounded && styles.presetActive,
                pressed && { opacity: 0.75 },
              ]}
            >
              <Text
                style={[
                  styles.presetText,
                  styles.presetSuggestedText,
                  currentVal === suggestedRounded && styles.presetActiveText,
                ]}
              >
                Kas Akhir ({rupiah(suggestedRounded)})
              </Text>
            </Pressable>
          )}
          {PRESETS.map((p) => {
            const active = currentVal === p.value;
            return (
              <Pressable
                key={p.value}
                accessibilityRole="button"
                onPress={() => onChange(String(p.value))}
                style={({ pressed }) => [
                  styles.presetChip,
                  active && styles.presetActive,
                  pressed && { opacity: 0.75 },
                ]}
              >
                <Text style={[styles.presetText, active && styles.presetActiveText]}>
                  {p.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {suggestedRounded > 0 && diffFromSuggested !== 0 && (
          <View style={styles.diffNote}>
            <Icon name="info" size={12} color={tags.warn.fg} />
            <Text style={styles.diffText}>
              Selisih dari kas akhir sebelumnya:{' '}
              {diffFromSuggested > 0 ? `+${rupiah(diffFromSuggested)}` : `−${rupiah(Math.abs(diffFromSuggested))}`}
            </Text>
          </View>
        )}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  hero: { alignItems: 'flex-start', gap: 10, paddingTop: 4, paddingBottom: 4 },
  heroTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14, width: '100%' },
  heroText: { flex: 1, gap: 4 },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    backgroundColor: colors.primary50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontSize: font.title, fontWeight: '800', color: colors.text },
  heroDesc: { fontSize: font.body, color: colors.muted, lineHeight: 20 },
  outletPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: radius.full,
    backgroundColor: colors.imageBg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  outletText: { fontSize: font.caption, fontWeight: '600', color: colors.muted },

  inputCard: { paddingVertical: 16, paddingHorizontal: 16, gap: 12 },
  inputHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  inputLabel: {
    fontSize: font.caption,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  resetText: { fontSize: font.caption, fontWeight: '700', color: colors.primary },

  amountInput: {
    backgroundColor: colors.imageBg,
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius.xl,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 24,
    fontWeight: '800',
    color: colors.text,
  },

  presets: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  presetChip: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.divider,
    backgroundColor: colors.white,
  },
  presetSuggested: {
    borderColor: colors.border,
    backgroundColor: colors.imageBg,
  },
  presetActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary50,
  },
  presetText: { fontSize: font.caption, fontWeight: '600', color: colors.muted },
  presetSuggestedText: { color: colors.text },
  presetActiveText: { color: colors.primary600, fontWeight: '700' },

  diffNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: radius.md,
    backgroundColor: tags.warn.bg,
  },
  diffText: { flex: 1, fontSize: font.caption, color: tags.warn.fg, fontWeight: '500' },
});
