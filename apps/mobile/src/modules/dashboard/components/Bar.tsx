import { StyleSheet, View } from 'react-native';

import { InfoRow } from '../../../components/InfoRow';
import { rupiah } from '../../cashier/helpers/cart';
import { colors } from '../../../styles/theme';

export function Bar({ label, value, max }: { label: string; value: number; max: number }) {
  return (
    <View style={{ gap: 4 }}>
      <InfoRow label={label} value={rupiah(value)} />
      <View style={[styles.track, { backgroundColor: colors.primary50 }]}>
        <View style={[styles.track, { backgroundColor: colors.primary, width: `${max ? (value / max) * 100 : 0}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: 4 },
});
