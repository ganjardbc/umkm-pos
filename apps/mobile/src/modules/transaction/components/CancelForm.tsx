import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AlertInfo } from '../../../components/AlertInfo';
import { Button } from '../../../components/Button';
import { Field } from '../../../components/Field';
import { Sheet } from '../../../components/Sheet';
import { useAuth } from '../../../helpers/auth';
import { canSubmitCancel } from '../helpers/order';
import { CANCEL_APPROVE } from '../services/rbac';

export function CancelForm(props: {
  code: string;
  busy: boolean;
  onSubmit: (body: { reason: string; approver_pin?: string }) => void;
  onClose: () => void;
}) {
  const { outlet } = useAuth();
  const needsPin = !outlet?.permissions.includes(CANCEL_APPROVE);
  const [reason, setReason] = useState('');
  const [pin, setPin] = useState('');

  return (
    <Sheet
      title="Batalkan Transaksi"
      subtitle={props.code}
      busy={props.busy}
      busyLabel="Membatalkan..."
      onClose={props.onClose}
      footer={
        <View style={styles.footerRow}>
          <Button title="Batal" variant="secondary" disabled={props.busy} onPress={props.onClose} style={styles.flexBtn} />
          <Button
            title={props.busy ? 'Membatalkan...' : 'Ya, Batalkan'}
            variant="danger"
            disabled={props.busy || !canSubmitCancel(reason, pin, needsPin)}
            onPress={() => props.onSubmit({ reason: reason.trim(), ...(needsPin && { approver_pin: pin }) })}
            style={styles.flexBtn}
          />
        </View>
      }
    >
      <AlertInfo
        severity="warn"
        icon="warning"
        description="Transaksi yang dibatalkan tidak dapat dikembalikan dan stok produk akan disesuaikan kembali."
      />
      <Field
        label="Alasan Pembatalan"
        placeholder="Contoh: pelanggan batal pesan, salah input..."
        maxLength={255}
        onChangeText={setReason}
        value={reason}
      />
      {needsPin && (
        <Field
          label="PIN Manajer (6 digit)"
          placeholder="Masukkan 6 digit PIN"
          keyboardType="number-pad"
          maxLength={6}
          secureTextEntry
          onChangeText={setPin}
          value={pin}
        />
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  footerRow: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
});
