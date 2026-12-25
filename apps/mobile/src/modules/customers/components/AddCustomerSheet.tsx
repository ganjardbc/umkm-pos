import { useState } from 'react';

import { ErrorText } from '../../../components/ErrorText';
import { Sheet } from '../../../components/Sheet';
import { Button } from '../../../components/Button';
import { Field } from '../../../components/Field';
import { useAuth } from '../../../helpers/auth';
import { lostAnswer } from '../../../services/api';

/** Mount only while adding, so the form starts empty each time. */
export function AddCustomerSheet(props: {
  onSaved: (name: string) => void;
  /** The answer never arrived, so the customer may or may not be saved. */
  onUnknown: (name: string) => void;
  onClose: () => void;
}) {
  const { request } = useAuth();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      await request('/customers', {
        method: 'POST',
        body: { name: name.trim(), phone: phone.trim() || undefined, note: note.trim() || undefined },
      });
      props.onSaved(name.trim());
    } catch (e) {
      // Not idempotent: without a phone number, sending again would add a second customer.
      if (lostAnswer(e)) return props.onUnknown(name.trim());
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <Sheet title="Tambah Pelanggan" busy={busy} busyLabel="Menyimpan..." onClose={props.onClose}>
      <Field label="Nama" maxLength={150} value={name} onChangeText={setName} />
      <Field label="Nomor telepon (opsional)" keyboardType="phone-pad" maxLength={30} value={phone} onChangeText={setPhone} />
      <Field label="Catatan (opsional)" maxLength={255} value={note} onChangeText={setNote} />
      {!!error && <ErrorText>{error}</ErrorText>}
      <Button title={busy ? 'Menyimpan...' : 'Simpan'} disabled={busy || !name.trim()} onPress={save} />
      <Button title="Batal" variant="text" disabled={busy} onPress={props.onClose} />
    </Sheet>
  );
}
