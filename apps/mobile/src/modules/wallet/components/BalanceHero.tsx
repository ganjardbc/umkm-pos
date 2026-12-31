import { StyleSheet, Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { rupiah } from '../../../helpers/format';
import { colors, font } from '../../../styles/theme';

/** The coloured balance panel on top of the wallet pages, with its actions. */
export function BalanceHero(props: {
  label: string;
  balance: number;
  actions?: { title: string; disabled?: boolean; onPress: () => void }[];
}) {
  return (
    <View style={styles.hero}>
      <Text style={styles.label}>{props.label}</Text>
      <Text adjustsFontSizeToFit numberOfLines={1} style={styles.value}>{rupiah(props.balance)}</Text>
      {!!props.actions?.length && (
        <View style={styles.actions}>
          {props.actions.map((action) => (
            <Button key={action.title} {...action} variant="secondary" style={styles.action} />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: colors.primary, borderRadius: 20, padding: 18, gap: 6 },
  label: { fontSize: font.label, fontWeight: '600', color: 'rgba(255,255,255,0.92)' },
  value: { fontSize: 32, fontWeight: '800', color: colors.white, letterSpacing: -0.5 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  action: { flex: 1 },
});
