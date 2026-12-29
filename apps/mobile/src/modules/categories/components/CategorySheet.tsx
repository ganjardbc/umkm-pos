import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '../../../components/Button';
import { ChoiceRow } from '../../../components/ChoiceRow';
import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { Sheet } from '../../../components/Sheet';
import { useAuth } from '../../../helpers/auth';
import { useDelete } from '../../../helpers/useDelete';
import { CATEGORY_DELETE, CATEGORY_UPDATE } from '../services/rbac';

export type Category = { id: string; name: string; description?: string | null; is_active: boolean };

// The API's rule for a category name.
const NAME_RULE = /^[a-zA-Z0-9\s\-_]+$/;

/** Adds a category, or edits `category`. Mount only while open. */
export function CategorySheet(props: { category?: Category; onDone: () => void; onClose: () => void }) {
  const { outlet, request } = useAuth();
  const { category } = props;
  const [name, setName] = useState(category?.name ?? '');
  const [description, setDescription] = useState(category?.description ?? '');
  const [active, setActive] = useState(category?.is_active ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { remove, deleting, error: deleteError } = useDelete(props.onDone);
  const can = (code: string) => !!outlet?.permissions.includes(code);
  const invalid = !!name.trim() && !NAME_RULE.test(name.trim());
  const canSave = !category || can(CATEGORY_UPDATE);

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      await request(category ? `/products/categories/${category.id}` : '/products/categories', {
        method: category ? 'PATCH' : 'POST',
        body: { name: name.trim(), description: description.trim(), is_active: active },
      });
      props.onDone();
    } catch (e) {
      // A repeated name is refused by the API, so trying again is safe.
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <Sheet
      title={category ? 'Ubah Kategori' : 'Tambah Kategori'}
      busy={busy || deleting}
      busyLabel={deleting ? 'Menghapus...' : 'Menyimpan...'}
      onClose={props.onClose}
      footer={
        <View style={styles.footerRow}>
          <Button title="Batal" variant="secondary" disabled={busy} onPress={props.onClose} style={styles.flexBtn} />
          {canSave && (
            <Button title="Simpan" disabled={busy || !name.trim() || invalid} onPress={save} style={styles.flexBtn} />
          )}
        </View>
      }
    >
      <Field label="Nama" autoCorrect={false} maxLength={100} value={name} onChangeText={setName} />
      {invalid && <ErrorText>Nama hanya boleh huruf, angka, spasi, - dan _.</ErrorText>}
      <Field label="Deskripsi (opsional)" maxLength={500} value={description} onChangeText={setDescription} />
      <ChoiceRow multiple checked={active} onPress={() => setActive(!active)}>Aktif</ChoiceRow>
      {!!(error || deleteError) && <ErrorText>{error || deleteError}</ErrorText>}
      {category && can(CATEGORY_DELETE) && (
        <Button
          title="Hapus Kategori"
          variant="danger"
          disabled={busy}
          onPress={() => remove(`/products/categories/${category.id}`, 'Hapus Kategori?', `Produk di "${category.name}" jadi tanpa kategori.`)}
        />
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  footerRow: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
});
