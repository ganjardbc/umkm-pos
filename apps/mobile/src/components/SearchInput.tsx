import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { common } from '../styles/common';
import { colors } from '../styles/theme';
import { Icon } from './Icon';

/** Search box of a list. `label` is what a screen reader says. */
export function SearchInput({ label, ...input }: TextInputProps & { label: string }) {
  return (
    <View style={styles.box}>
      <Icon name="search" size={16} color={colors.faint} />
      <TextInput {...input} accessibilityLabel={label} style={[common.input, styles.input]} />
      {!!input.value && (
        <Pressable accessibilityRole="button" accessibilityLabel="Hapus pencarian" onPress={() => input.onChangeText?.('')} style={styles.clear}>
          <Icon name="times" size={14} color={colors.muted} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', paddingLeft: 14, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.border, borderRadius: common.input.borderRadius },
  input: { flex: 1, borderWidth: 0, paddingLeft: 10 },
  clear: { width: 44, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
});
