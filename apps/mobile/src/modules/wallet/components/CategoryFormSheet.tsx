import { useState } from 'react';
import { Text } from 'react-native';

import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { FormFooter } from '../../../components/FormFooter';
import { SelectField } from '../../../components/SelectField';
import { Sheet } from '../../../components/Sheet';
import { Tabs } from '../../../components/Tabs';
import { useAuth } from '../../../helpers/auth';
import { lostAnswer } from '../../../services/api';
import { common } from '../../../styles/common';
import { categoryHint } from '../../cash-session/helpers/categories';
import { CATEGORY_GROUPS, groupOf, type CustomCategory, type Direction } from '../helpers/categories';

/** Adds a category of the merchant's own, or edits `category`. Its direction is fixed once made. */
export function CategoryFormSheet(props: {
  category?: CustomCategory;
  onSaved: (notice: string) => void;
  onClose: () => void;
}) {
  const { request } = useAuth();
  const { category } = props;
  const before = category ? groupOf(category.base_category) : '';
  const [direction, setDirection] = useState<Direction>(category?.direction ?? 'out');
  const [name, setName] = useState(category?.name ?? '');
  const [group, setGroup] = useState(before);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      await request(category ? `/entry-categories/${category.id}` : '/entry-categories', {
        method: category ? 'PATCH' : 'POST',
        body: category
          ? // Only a real change of group, so a finer built-in category is not overwritten.
            { name: name.trim(), ...(group !== before && { base_category: group }) }
          : { name: name.trim(), direction, base_category: group },
      });
      props.onSaved('Kategori tersimpan.');
    } catch (e) {
      if (!category && lostAnswer(e)) return props.onSaved('Jawaban server tidak diterima. Cek daftar di bawah sebelum menambah lagi.');
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <Sheet
      title={category ? 'Ubah Kategori' : 'Tambah Kategori'}
      busy={busy}
      busyLabel="Menyimpan..."
      onClose={props.onClose}
      footer={<FormFooter busy={busy} disabled={!name.trim() || !group} onCancel={props.onClose} onSubmit={save} />}
    >
      {!category && (
        <Tabs
          items={[
            { value: 'in', label: 'Pemasukan' },
            { value: 'out', label: 'Pengeluaran' },
          ]}
          selected={direction}
          onSelect={(next: Direction) => {
            setDirection(next);
            // A group of the other direction would be rejected.
            setGroup('');
          }}
        />
      )}
      <Field label="Nama" maxLength={60} value={name} onChangeText={setName} placeholder="Contoh: Uang parkir" />
      <SelectField title="Kelompok" placeholder="Pilih kelompok" items={CATEGORY_GROUPS[direction]} value={group} onChange={setGroup} />
      {!!categoryHint(group) && <Text style={common.muted}>{categoryHint(group)}</Text>}
      {!!error && <ErrorText assertive>{error}</ErrorText>}
    </Sheet>
  );
}
