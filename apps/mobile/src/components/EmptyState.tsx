import { StyleSheet, Text, View } from 'react-native';

import { common } from '../styles/common';
import { colors, radius } from '../styles/theme';
import { Button } from './Button';
import { Icon } from './Icon';

/** The one empty state: icon, what is missing, what to do about it. */
export function EmptyState(props: {
  icon: React.ComponentProps<typeof Icon>['name'];
  title: string;
  description?: string;
  action?: { title: string; onPress: () => void };
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.icon}>
        <Icon name={props.icon} size={32} color={colors.primary} />
      </View>
      <Text style={[common.bold, styles.text]}>{props.title}</Text>
      {!!props.description && <Text style={[common.muted, styles.text, { marginBottom: 4 }]}>{props.description}</Text>}
      {props.action && <Button {...props.action} />}
    </View>
  );
}

const styles = StyleSheet.create({
  // flexGrow, not flex: inside a card flex: 1 would collapse to no height.
  empty: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 16 },
  icon: { width: 80, height: 80, borderRadius: radius.full, backgroundColor: colors.primary50, alignItems: 'center', justifyContent: 'center' },
  text: { textAlign: 'center' },
});
