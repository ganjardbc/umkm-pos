import { useState } from 'react';

import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { FormFooter } from '../../../components/FormFooter';
import { Sheet } from '../../../components/Sheet';
import { useAuth } from '../../../helpers/auth';
import { lostAnswer } from '../../../services/api';
import type { Supplier } from '../services/api';

/** Adds a supplier, or edits `supplier`. */
export function SupplierFormSheet(props: {
  supplier?: Supplier;
  onSaved: (supplier: Supplier) => void;
  onClose: () => void;
}) {
  const { request } = useAuth();
  const { supplier } = props;
  const [name, setName] = useState(supplier?.name ?? '');
  const [phone, setPhone] = useState(supplier?.phone ?? '');
  const [note, setNote] = useState(supplier?.note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      props.onSaved(
        await request<Supplier>(supplier ? `/suppliers/${supplier.id}` : '/suppliers', {
          method: supplier ? 'PATCH' : 'POST',
          body: { name: name.trim(), phone: phone.trim(), note: note.trim() },
        }),
      );
    } catch (e) {
      // Adding is not idempotent.
      setError(
        !supplier && lostAnswer(e)
          ? 'Jawaban server tidak diterima. Cek daftar supplier dulu sebelum menyimpan lagi.'
          : e instanceof Error ? e.message : String(e),
      );
      setBusy(false);
    }
  };

  return (
    <Sheet
      title={supplier ? 'Ubah Supplier' : 'Supplier Baru'}
      busy={busy}
      busyLabel="Menyimpan..."
      onClose={props.onClose}
      footer={<FormFooter busy={busy} disabled={!name.trim()} onCancel={props.onClose} onSubmit={save} />}
    >
      <Field label="Nama" maxLength={150} value={name} onChangeText={setName} placeholder="Contoh: Toko Grosir Jaya" />
      <Field label="No. telepon (opsional)" keyboardType="phone-pad" maxLength={30} value={phone} onChangeText={setPhone} placeholder="0812xxxxxxx" />
      <Field label="Catatan (opsional)" maxLength={255} value={note} onChangeText={setNote} placeholder="Contoh: kirim tiap Senin" />
      {!!error && <ErrorText assertive>{error}</ErrorText>}
    </Sheet>
  );
}
