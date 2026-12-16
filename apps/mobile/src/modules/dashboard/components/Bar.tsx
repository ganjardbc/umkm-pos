import { StyleSheet, View } from 'react-native';

import { InfoRow } from '../../../components/InfoRow';
import { rupiah } from '../../cashier/helpers/cart';
import { colors } from '../../../styles/theme';

/** `text` replaces the rupiah figure, for values that are not money. */
export function Bar({ label, value, max, text = rupiah(value) }: { label: string; value: number; max: number; text?: string }) {
  return (
    <View style={{ gap: 4 }}>
      <InfoRow label={label} value={text} />
      <View style={[styles.track, { backgroundColor: colors.primary50 }]}>
        <View style={[styles.track, { backgroundColor: colors.primary, width: `${max ? (value / max) * 100 : 0}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: 4 },
});
