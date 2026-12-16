import { Pressable, StyleSheet, Text } from 'react-native';

export function Button(props: { title: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!props.disabled }}
      disabled={props.disabled}
      onPress={props.onPress}
      style={[styles.button, props.disabled && styles.disabled]}
    >
      <Text style={styles.buttonText}>{props.title}</Text>
    </Pressable>
  );
}

export function Chip(props: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: props.selected }}
      onPress={props.onPress}
      style={[styles.chip, props.selected && styles.chipOn]}
    >
      <Text style={props.selected && styles.chipTextOn}>{props.label}</Text>
    </Pressable>
  );
}

/** Digits only, for rupiah and percent inputs. */
export const toNumber = (text: string) => Number(text.replace(/\D/g, '') || 0);

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#fff', padding: 24, gap: 12 },
  center: { justifyContent: 'center' },
  title: { fontSize: 24, fontWeight: '700' },
  message: { fontSize: 16 },
  error: { fontSize: 16, color: '#b00020' },
  input: { borderWidth: 1, borderColor: '#bbb', borderRadius: 8, padding: 14, fontSize: 16 },
  row: { paddingVertical: 16, borderBottomWidth: 1, borderColor: '#ddd' },
  button: { backgroundColor: '#111', borderRadius: 8, padding: 16, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  disabled: { opacity: 0.4 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#bbb', borderRadius: 20, paddingVertical: 10, paddingHorizontal: 14 },
  chipOn: { backgroundColor: '#111', borderColor: '#111' },
  chipTextOn: { color: '#fff' },
  bold: { fontSize: 18, fontWeight: '700' },
});
