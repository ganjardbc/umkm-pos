import { useState } from 'react';
import { Modal, ScrollView, Text } from 'react-native';

import { Button } from '../../../components/Button';
import { Field } from '../../../components/Field';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { useAuth } from '../../../helpers/auth';
import { lostAnswer } from '../../../services/api';
import { common } from '../../../styles/common';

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
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={() => { if (!busy) props.onClose(); }}>
      <ScrollView contentContainerStyle={[common.screen, { flex: 0 }]} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <LoadingOverlay visible={busy} label="Menyimpan..." />
        <Text accessibilityRole="header" style={common.title}>Tambah Pelanggan</Text>
        <Field label="Nama" maxLength={150} value={name} onChangeText={setName} />
        <Field label="Nomor telepon (opsional)" keyboardType="phone-pad" maxLength={30} value={phone} onChangeText={setPhone} />
        <Field label="Catatan (opsional)" maxLength={255} value={note} onChangeText={setNote} />
        {!!error && <Text accessibilityLiveRegion="polite" style={common.error}>{error}</Text>}
        <Button title={busy ? 'Menyimpan...' : 'Simpan'} disabled={busy || !name.trim()} onPress={save} />
        <Button title="Batal" variant="text" disabled={busy} onPress={props.onClose} />
      </ScrollView>
    </Modal>
  );
}
