import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AlertInfo } from '../../../components/AlertInfo';
import { Button } from '../../../components/Button';
import { Field } from '../../../components/Field';
import { SelectField } from '../../../components/SelectField';
import { Sheet } from '../../../components/Sheet';
import { useAuth } from '../../../helpers/auth';
import { canSubmitCancel } from '../helpers/order';
import { CANCEL_APPROVE } from '../services/rbac';

export function CancelForm(props: {
  code: string;
  busy: boolean;
  /** 'pending' = nothing was paid, so there is nothing to refund. */
  paymentMethod: string;
  onSubmit: (body: { reason: string; approver_pin?: string; refund_wallet_id?: string }) => void;
  onClose: () => void;
}) {
  const { outlet, request } = useAuth();
  const needsPin = !outlet?.permissions.includes(CANCEL_APPROVE);
  const [reason, setReason] = useState('');
  const [pin, setPin] = useState('');
  const paid = props.paymentMethod !== 'pending';
  const [wallets, setWallets] = useState<{ id: string; name: string }[]>([]);
  // 'origin' = the wallet that received the payment, the API's default.
  const [refundFrom, setRefundFrom] = useState('origin');

  useEffect(() => {
    if (!paid || !outlet) return;
    // Without the list the refund still goes back where the money came from.
    request<{ id: string; name: string }[]>(`/wallets?outlet_id=${outlet.id}`).then(setWallets).catch(() => {});
  }, []);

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
            onPress={() =>
              props.onSubmit({
                reason: reason.trim(),
                ...(needsPin && { approver_pin: pin }),
                ...(refundFrom !== 'origin' && { refund_wallet_id: refundFrom }),
              })
            }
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
      {paid && !!wallets.length && (
        <SelectField
          title="Uang dikembalikan dari"
          items={[
            { id: 'origin', label: props.paymentMethod === 'cash' ? 'Asal pembayaran (laci kasir)' : 'Asal pembayaran (non-tunai)' },
            ...wallets.map((w) => ({ id: w.id, label: w.name })),
          ]}
          value={refundFrom}
          onChange={setRefundFrom}
        />
      )}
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
