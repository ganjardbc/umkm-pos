import { StyleSheet, Text, View } from 'react-native';

import { font, radius, tags } from '../styles/theme';

export function Tag(props: { label: string; severity: keyof typeof tags }) {
  const { bg, fg } = tags[props.severity];
  return (
    <View style={[styles.tag, { backgroundColor: bg }]}>
      <Text style={[styles.tagText, { color: fg }]}>{props.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { borderRadius: radius.md, paddingHorizontal: 8, paddingVertical: 4, alignSelf: 'flex-start' },
  tagText: { fontSize: font.caption, fontWeight: '700' },
});
