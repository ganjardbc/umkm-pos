import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { colors, font, radius, tags } from './theme';

export function Button(props: { title: string; onPress: () => void; disabled?: boolean; variant?: 'text' | 'outline' | 'danger'; small?: boolean }) {
  const { variant } = props;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!props.disabled }}
      disabled={props.disabled}
      // Compact look, still a 44pt touch target.
      hitSlop={props.small ? 6 : 2}
      onPress={props.onPress}
      style={({ pressed }) => [
        styles.button,
        props.small && styles.buttonSmall,
        pressed && styles.buttonPressed,
        variant === 'text' && styles.buttonPlain,
        variant === 'outline' && styles.buttonOutline,
        variant === 'danger' && styles.buttonDanger,
        props.disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.buttonText, props.small && { fontSize: font.label }, variant === 'text' && styles.buttonPlainText, variant === 'outline' && { color: colors.primary }, variant === 'danger' && { color: colors.danger }]}>{props.title}</Text>
    </Pressable>
  );
}

export function Tag(props: { label: string; severity: keyof typeof tags }) {
  const { bg, fg } = tags[props.severity];
  return (
    <View style={[styles.tag, { backgroundColor: bg }]}>
      <Text style={[styles.tagText, { color: fg }]}>{props.label}</Text>
    </View>
  );
}

/** Label above the input, like the web's vertical UiFormGroup. */
export function Field({ label, secureTextEntry, ...input }: TextInputProps & { label: string }) {
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputBox, focused && styles.inputFocused]}>
        <TextInput
          {...input}
          accessibilityLabel={label}
          onBlur={() => setFocused(false)}
          onFocus={() => setFocused(true)}
          secureTextEntry={secureTextEntry && !shown}
          style={styles.inputInner}
        />
        {secureTextEntry && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={shown ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
            onPress={() => setShown(!shown)}
            style={styles.toggle}
          >
            <Text style={styles.label}>{shown ? 'Sembunyi' : 'Lihat'}</Text>
          </Pressable>
        )}
      </View>
    </View>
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
  screen: { flex: 1, backgroundColor: colors.white, padding: 24, gap: 12 },
  center: { justifyContent: 'center' },
  title: { fontSize: font.title, fontWeight: '700', color: colors.text },
  message: { fontSize: font.body, color: colors.text },
  error: { fontSize: font.body, color: colors.danger },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: 14, fontSize: font.body, color: colors.text },
  row: { paddingVertical: 16, borderBottomWidth: 1, borderColor: colors.divider },
  button: { backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: 14, alignItems: 'center' },
  buttonSmall: { paddingVertical: 7, paddingHorizontal: 12, alignSelf: 'flex-start' },
  buttonPressed: { backgroundColor: colors.primary600 },
  buttonText: { color: colors.white, fontSize: font.body, fontWeight: '600' },
  buttonPlain: { backgroundColor: 'transparent' },
  buttonPlainText: { color: colors.muted },
  disabled: { opacity: 0.6 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.full, paddingVertical: 10, paddingHorizontal: 14 },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipTextOn: { color: colors.white },
  bold: { fontSize: font.lead, fontWeight: '700', color: colors.text },
  field: { gap: 8 },
  label: { fontSize: font.label, fontWeight: '600', color: colors.label },
  inputBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: radius.md },
  inputFocused: { borderColor: colors.primary },
  inputInner: { flex: 1, paddingHorizontal: 12, paddingVertical: 12, fontSize: font.body, color: colors.text },
  toggle: { paddingHorizontal: 12, minHeight: 44, justifyContent: 'center' },
  authScreen: { flexGrow: 1, justifyContent: 'center', padding: 16, backgroundColor: colors.primary },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    paddingHorizontal: 16,
    paddingVertical: 32,
    gap: 16,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  logo: { width: 176, height: undefined, aspectRatio: 5 / 2, alignSelf: 'center' },
  tag: { borderRadius: radius.md, paddingHorizontal: 8, paddingVertical: 4, alignSelf: 'flex-start' },
  tagText: { fontSize: font.caption, fontWeight: '700' },
  appScreen: { flex: 1, backgroundColor: colors.appBg, padding: 16, gap: 16 },
  muted: { fontSize: font.caption, color: colors.faint },
  price: { fontSize: font.lead, fontWeight: '700', color: colors.primary },
  productName: { fontSize: font.body, fontWeight: '600', color: colors.text },
  productImage: { width: '100%', aspectRatio: 16 / 9, borderRadius: radius.xl, backgroundColor: colors.imageBg },
  productCard: { paddingVertical: 16, gap: 12 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  gridCard: { flex: 1, maxWidth: '50%', paddingVertical: 12, paddingHorizontal: 12, gap: 6 },
  buttonOutline: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.primary },
  buttonDanger: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.danger },
  cartBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 12 },
  round: { width: 44, height: 44, borderRadius: radius.full, borderWidth: 1, borderColor: colors.primary, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  roundText: { fontSize: font.title, color: colors.primary },
  tile: { flexBasis: '45%', flexGrow: 1, borderWidth: 1, borderColor: colors.divider, borderRadius: 8, paddingVertical: 16, alignItems: 'center' },
  tileOn: { borderColor: colors.primary, backgroundColor: colors.primary50 },
  box: { backgroundColor: tags.secondary.bg, borderRadius: 8, padding: 12 },
  footer: { padding: 16, backgroundColor: colors.white, borderTopWidth: 1, borderColor: colors.divider },
  header: { backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.divider },
  headerLogo: { width: 80, height: 32, marginLeft: 16 },
  switcher: { flexDirection: 'row', alignItems: 'center', gap: 8, marginRight: 16, maxWidth: 190, paddingVertical: 3, paddingLeft: 3, paddingRight: 10, borderWidth: 1, borderColor: colors.divider, borderRadius: radius.full, backgroundColor: colors.imageBg },
  switcherAvatar: { width: 22, height: 22, borderRadius: radius.full, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  switcherInitial: { fontSize: font.caption, fontWeight: '700', color: colors.white },
  switcherName: { fontSize: font.label, fontWeight: '600', color: colors.text },
  outletCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderWidth: 1.5, borderColor: 'transparent' },
  outletOn: { borderColor: colors.primary },
  avatar: { width: 44, height: 44, borderRadius: radius.xl, backgroundColor: colors.primary50, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: font.lead, fontWeight: '700', color: colors.primary },
  stepCard: { flexDirection: 'row', gap: 12, paddingVertical: 14, paddingHorizontal: 14 },
  stepNumber: { width: 28, height: 28, borderRadius: radius.full, backgroundColor: colors.primary50, alignItems: 'center', justifyContent: 'center' },
  logoSmall: { width: 150, height: undefined, aspectRatio: 5 / 2, alignSelf: 'center' },
  version: { fontSize: font.caption, color: colors.faint, textAlign: 'center' },
});
