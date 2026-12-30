import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Field } from '../../../components/Field';
import { SelectField } from '../../../components/SelectField';
import { Sheet } from '../../../components/Sheet';
import { Tabs } from '../../../components/Tabs';
import { rupiah } from '../../../helpers/format';
import { toNumber } from '../../../helpers/number';
import { cashReason, REASON_CODES } from '../helpers/summary';

export type CashEntry = { type: 'in' | 'out'; amount: number; reason: string; reason_code?: string };

/** `onSubmit` resolves true when recorded, which clears the form. */
export function CashEntryForm({
  busy,
  initialType = 'in',
  onSubmit,
  onClose,
}: {
  busy: boolean;
  initialType?: 'in' | 'out';
  onSubmit: (entry: CashEntry) => Promise<boolean>;
  onClose: () => void;
}) {
  const [type, setType] = useState<'in' | 'out'>(initialType);
  const [code, setCode] = useState('');
  const [amount, setAmount] = useState('');
  const [typed, setTyped] = useState('');
  const reason = cashReason(type, code, typed);

  const submit = async () => {
    const recorded = await onSubmit({ type, amount: toNumber(amount), reason, ...(code && { reason_code: code }) });
    if (!recorded) return;
    setCode('');
    setAmount('');
    setTyped('');
  };

  return (
    <Sheet
      title="Catat Kas"
      busy={busy}
      onClose={onClose}
      footer={
        <View style={styles.footerRow}>
          <Button title="Batal" variant="secondary" disabled={busy} onPress={onClose} style={styles.flexBtn} />
          <Button
            title={busy ? 'Menyimpan...' : 'Simpan'}
            disabled={busy || !toNumber(amount) || !reason}
            onPress={submit}
            style={styles.flexBtn}
          />
        </View>
      }
    >
      <Tabs
        items={[{ value: 'in', label: 'Kas Masuk' }, { value: 'out', label: 'Kas Keluar' }]}
        selected={type}
        onSelect={(next) => {
          setType(next);
          setCode('');
        }}
      />
      <SelectField
        title="Kategori"
        placeholder="Pilih kategori (opsional)"
        // "none" clears the choice; the picker cannot confirm an empty id.
        items={[{ id: 'none', label: 'Tanpa kategori' }, ...REASON_CODES[type].map((o) => ({ id: o.value, label: o.label }))]}
        value={code || 'none'}
        onChange={(id) => setCode(id === 'none' ? '' : id)}
      />
      <Field
        label="Nominal (Rp)"
        keyboardType="number-pad"
        placeholder="Rp0"
        onChangeText={(text) => setAmount(text.replace(/\D/g, ''))}
        value={amount ? rupiah(amount) : ''}
      />
      <Field label="Alasan" maxLength={255} onChangeText={setTyped} value={typed} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  footerRow: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
});
