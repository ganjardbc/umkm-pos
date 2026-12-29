import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '../../../components/Button';
import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { Sheet } from '../../../components/Sheet';
import { useAuth } from '../../../helpers/auth';
import { lostAnswer } from '../../../services/api';

export type CustomerFields = { id: string; name: string; phone?: string | null; note?: string | null };

/** Adds a customer, or edits `customer`. Mount only while open, so the form starts fresh each time. */
export function CustomerFormSheet(props: {
  customer?: CustomerFields;
  onSaved: (name: string) => void;
  /** The answer never arrived, so a new customer may or may not be saved. */
  onUnknown?: (name: string) => void;
  onClose: () => void;
}) {
  const { request } = useAuth();
  const { customer } = props;
  const [name, setName] = useState(customer?.name ?? '');
  const [phone, setPhone] = useState(customer?.phone ?? '');
  const [note, setNote] = useState(customer?.note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      // null clears a field on edit.
      await request(customer ? `/customers/${customer.id}` : '/customers', {
        method: customer ? 'PATCH' : 'POST',
        body: { name: name.trim(), phone: phone.trim() || null, note: note.trim() },
      });
      props.onSaved(name.trim());
    } catch (e) {
      // Adding is not idempotent: without a phone number, sending again would add a second customer.
      if (!customer && props.onUnknown && lostAnswer(e)) return props.onUnknown(name.trim());
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <Sheet
      title={customer ? 'Ubah Pelanggan' : 'Tambah Pelanggan'}
      busy={busy}
      busyLabel="Menyimpan..."
      onClose={props.onClose}
      footer={
        <View style={styles.footerRow}>
          <Button title="Batal" variant="secondary" disabled={busy} onPress={props.onClose} style={styles.flexBtn} />
          <Button title={busy ? 'Menyimpan...' : 'Simpan'} disabled={busy || !name.trim()} onPress={save} style={styles.flexBtn} />
        </View>
      }
    >
      <Field label="Nama" autoCorrect={false} maxLength={150} value={name} onChangeText={setName} />
      <Field label="Nomor telepon (opsional)" keyboardType="phone-pad" maxLength={30} value={phone} onChangeText={setPhone} />
      <Field label="Catatan (opsional)" maxLength={255} value={note} onChangeText={setNote} />
      {!!error && <ErrorText>{error}</ErrorText>}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  footerRow: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
});
