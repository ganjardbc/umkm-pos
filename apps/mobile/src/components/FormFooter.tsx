import { StyleSheet, View } from 'react-native';

import { Button } from './Button';

/** "Batal" and the submit button of a form sheet. */
export function FormFooter(props: {
  title?: string;
  busy?: boolean;
  disabled?: boolean;
  danger?: boolean;
  cancelTitle?: string;
  onCancel: () => void;
  onSubmit: () => void;
}) {
  return (
    <View style={styles.row}>
      <Button title={props.cancelTitle ?? 'Batal'} variant="secondary" disabled={props.busy} onPress={props.onCancel} style={styles.fill} />
      <Button
        title={props.title ?? 'Simpan'}
        variant={props.danger ? 'danger' : undefined}
        disabled={props.busy || props.disabled}
        onPress={props.onSubmit}
        style={styles.fill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  fill: { flex: 1 },
});
