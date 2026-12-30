import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { common } from '../styles/common';
import { colors, font, radius } from '../styles/theme';
import { Icon } from './Icon';

/** Label above the input, like the web's vertical UiFormGroup. `error` sits under it. */
export function Field({ label, error, secureTextEntry, ...input }: TextInputProps & { label: string; error?: string }) {
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={common.label}>{label}</Text>
      <View style={[styles.inputBox, focused && styles.inputFocused, !!error && styles.inputError]}>
        <TextInput
          {...input}
          accessibilityLabel={label}
          accessibilityHint={error}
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
            <Icon name={shown ? 'eyeSlash' : 'eye'} size={18} color={colors.muted} />
          </Pressable>
        )}
      </View>
      {!!error && (
        <View accessibilityLiveRegion="polite" style={styles.errorRow}>
          <Icon name="warning" size={13} color={colors.danger} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -2 },
  errorText: { flex: 1, fontSize: font.label, color: colors.danger },
  inputError: { borderColor: colors.danger },
  inputBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.white },
  inputFocused: { borderColor: colors.primary },
  inputInner: { flex: 1, paddingHorizontal: 12, paddingVertical: 12, fontSize: font.body, color: colors.text },
  toggle: { paddingHorizontal: 12, minHeight: 44, justifyContent: 'center' },
});
