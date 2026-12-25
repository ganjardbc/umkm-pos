import { useState } from 'react';

import { useAuth } from '../../../helpers/auth';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Field } from '../../../components/Field';
import { canSubmitCancel } from '../helpers/order';
import { CANCEL_APPROVE } from '../services/rbac';

export function CancelForm(props: {
  busy: boolean;
  onSubmit: (body: { reason: string; approver_pin?: string }) => void;
  onClose: () => void;
}) {
  const { outlet } = useAuth();
  const needsPin = !outlet?.permissions.includes(CANCEL_APPROVE);
  const [reason, setReason] = useState('');
  const [pin, setPin] = useState('');

  return (
    <Card>
      <Field label="Alasan pembatalan" maxLength={255} onChangeText={setReason} value={reason} />
      {needsPin && (
        <Field label="PIN manajer (6 digit)" keyboardType="number-pad" maxLength={6} secureTextEntry onChangeText={setPin} value={pin} />
      )}
      <Button
        title={props.busy ? 'Membatalkan...' : 'Batalkan transaksi'}
        variant="danger"
        disabled={props.busy || !canSubmitCancel(reason, pin, needsPin)}
        onPress={() => props.onSubmit({ reason: reason.trim(), ...(needsPin && { approver_pin: pin }) })}
      />
      <Button title="Tidak jadi" variant="text" onPress={props.onClose} />
    </Card>
  );
}
