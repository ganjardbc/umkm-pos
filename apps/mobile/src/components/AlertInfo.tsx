import { StyleSheet, Text, View } from 'react-native';

import { common } from '../styles/common';
import { radius, tags } from '../styles/theme';
import { Icon, type IconName } from './Icon';

/** A tinted notice. `severity` picks the colors; a small icon and an accent border sit on the left. */
export function AlertInfo(props: { severity: keyof typeof tags; icon: IconName; title?: string; description?: string }) {
  const { bg, fg } = tags[props.severity];
  return (
    <View accessible accessibilityRole="alert" style={[styles.box, { backgroundColor: bg, borderColor: fg }]}>
      <Icon name={props.icon} color={fg} size={14} />
      <View style={styles.text}>
        {!!props.title && <Text style={[common.bold, { color: fg }]}>{props.title}</Text>}
        {!!props.description && <Text style={[common.message, { color: fg }]}>{props.description}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: radius.md, borderLeftWidth: 4 },
  text: { flex: 1, gap: 4 },
});
