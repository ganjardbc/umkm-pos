import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '../../../components/Button';
import { ChoiceRow } from '../../../components/ChoiceRow';
import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { Sheet } from '../../../components/Sheet';
import { useAuth } from '../../../helpers/auth';
import { toNumber } from '../../../helpers/number';
import { useDelete } from '../../../helpers/useDelete';

export type Table = { id: string; code: string; name: string; capacity?: number | null; is_active: boolean };

/** Adds a table, or edits `table`. Mount only while open. */
export function TableSheet(props: { outletId: string; table?: Table; onDone: () => void; onClose: () => void }) {
  const { request } = useAuth();
  const { table } = props;
  const [code, setCode] = useState(table?.code ?? '');
  const [name, setName] = useState(table?.name ?? '');
  // 0 = not set; the API wants at least 1 or nothing.
  const [capacity, setCapacity] = useState(table?.capacity ?? 0);
  const [active, setActive] = useState(table?.is_active ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { remove, deleting, error: deleteError } = useDelete(props.onDone);
  const path = `/outlets/${props.outletId}/tables${table ? `/${table.id}` : ''}`;

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      await request(path, {
        method: table ? 'PATCH' : 'POST',
        body: { code: code.trim(), name: name.trim(), capacity: capacity || undefined, is_active: active },
      });
      props.onDone();
    } catch (e) {
      // A repeated code is refused by the API, so trying again is safe.
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <Sheet
      title={table ? 'Ubah Meja' : 'Tambah Meja'}
      busy={busy || deleting}
      busyLabel={deleting ? 'Menghapus...' : 'Menyimpan...'}
      onClose={props.onClose}
      footer={
        <View style={styles.footerRow}>
          <Button title="Batal" variant="secondary" disabled={busy} onPress={props.onClose} style={styles.flexBtn} />
          <Button title="Simpan" disabled={busy || !code.trim() || !name.trim()} onPress={save} style={styles.flexBtn} />
        </View>
      }
    >
      <Field label="Kode" autoCapitalize="characters" autoCorrect={false} maxLength={50} value={code} onChangeText={setCode} />
      <Field label="Nama" autoCorrect={false} maxLength={150} value={name} onChangeText={setName} />
      <Field label="Kapasitas (opsional)" keyboardType="number-pad" maxLength={3} value={capacity ? String(capacity) : ''} onChangeText={(text) => setCapacity(toNumber(text))} />
      <ChoiceRow multiple checked={active} onPress={() => setActive(!active)}>Aktif</ChoiceRow>
      {!!(error || deleteError) && <ErrorText>{error || deleteError}</ErrorText>}
      {table && <Button title="Hapus Meja" variant="danger" disabled={busy} onPress={() => remove(path, 'Hapus Meja?', table.name)} />}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  footerRow: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
});
