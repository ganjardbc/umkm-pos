import { useState } from 'react';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Field } from '../../../components/Field';
import { FilterChips } from '../../../components/FilterChips';
import { toNumber } from '../../../helpers/number';
import { cashReason, REASON_CODES } from '../helpers/summary';

export type CashEntry = { type: 'in' | 'out'; amount: number; reason: string; reason_code?: string };

/** `onSubmit` resolves true when recorded, which clears the form. */
export function CashEntryForm({ busy, onSubmit }: { busy: boolean; onSubmit: (entry: CashEntry) => Promise<boolean> }) {
  const [type, setType] = useState<'in' | 'out'>('in');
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
    <Card>
      <FilterChips
        items={[{ value: 'in', label: 'Kas Masuk' }, { value: 'out', label: 'Kas Keluar' }]}
        selected={type}
        onSelect={(next) => {
          setType(next as 'in' | 'out');
          setCode('');
        }}
      />
      <FilterChips items={REASON_CODES[type]} selected={code} onSelect={setCode} />
      <Field label="Jumlah (Rp)" keyboardType="number-pad" onChangeText={setAmount} value={amount} />
      <Field label="Keterangan" maxLength={255} onChangeText={setTyped} value={typed} />
      <Button title={busy ? 'Menyimpan...' : 'Catat kas'} disabled={busy || !toNumber(amount) || !reason} onPress={submit} />
    </Card>
  );
}
