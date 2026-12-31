import { useEffect, useState } from 'react';
import { Text } from 'react-native';

import { AlertInfo } from '../../../components/AlertInfo';
import { DateField } from '../../../components/DateField';
import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { FormFooter } from '../../../components/FormFooter';
import { MoneyField } from '../../../components/MoneyField';
import { SelectField } from '../../../components/SelectField';
import { Sheet } from '../../../components/Sheet';
import { Tabs } from '../../../components/Tabs';
import { useAuth } from '../../../helpers/auth';
import { rupiah } from '../../../helpers/format';
import { retryMessage, useClientRef } from '../../../helpers/useClientRef';
import { common } from '../../../styles/common';
import { categoryHint, categoryOptions, categoryPayload } from '../../cash-session/helpers/categories';
import { CATEGORIES, occurredAt, type CustomCategory } from '../helpers/categories';
import type { Wallet } from '../services/api';

export type Mode = 'in' | 'out' | 'transfer';

/** "Catat Uang": money in, out, or between two wallets. Mount only while open. */
export function MovementSheet(props: {
  wallets: Wallet[];
  walletId?: string;
  initialMode?: Mode;
  onSaved: (notice: string) => void;
  onClose: () => void;
}) {
  const { request } = useAuth();
  const clientRef = useClientRef();
  const [mode, setMode] = useState<Mode>(props.initialMode ?? 'out');
  const [sourceId, setSourceId] = useState(props.walletId ?? props.wallets[0]?.id ?? '');
  const [targetId, setTargetId] = useState('');
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState<number | null>(null);
  const [date, setDate] = useState(() => new Date());
  const [note, setNote] = useState('');
  const [custom, setCustom] = useState<CustomCategory[]>([]);
  const [customError, setCustomError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // Without these the built-in categories still work.
    request<CustomCategory[]>('/entry-categories').then(setCustom).catch(() => setCustomError(true));
  }, []);

  const transfer = mode === 'transfer';
  const source = props.wallets.find((w) => w.id === sourceId);
  const target = props.wallets.find((w) => w.id === targetId);
  const cash = source?.type === 'cash' || (transfer && target?.type === 'cash');
  const negative = mode !== 'in' && !!source && !!amount && amount > source.balance;
  const hint = transfer ? undefined : categoryHint(category, custom);
  const option = (w: Wallet) => ({ id: w.id, label: w.name, hint: rupiah(w.balance) });

  const save = async () => {
    setBusy(true);
    setError('');
    const body = {
      direction: mode === 'in' ? 'in' : 'out',
      ...(transfer ? { category: 'pindah_dana', to_wallet_id: targetId } : categoryPayload(category, custom)),
      amount,
      note: note.trim() || undefined,
      occurred_at: occurredAt(date, !!cash),
    };
    try {
      const saved = await request<{ negative?: boolean }>(`/wallets/${sourceId}/movements`, {
        method: 'POST',
        body: { ...body, client_ref: clientRef({ sourceId, ...body }) },
      });
      props.onSaved(saved.negative ? 'Catatan uang tersimpan. Saldonya sekarang minus.' : 'Catatan uang tersimpan.');
    } catch (e) {
      setError(retryMessage(e));
      setBusy(false);
    }
  };

  return (
    <Sheet
      title="Catat Uang"
      busy={busy}
      busyLabel="Menyimpan..."
      onClose={props.onClose}
      footer={
        <FormFooter
          busy={busy}
          disabled={!source || !amount || (transfer ? !target : !category)}
          onCancel={props.onClose}
          onSubmit={save}
        />
      }
    >
      <Tabs
        items={[
          { value: 'in', label: 'Pemasukan' },
          { value: 'out', label: 'Pengeluaran' },
          { value: 'transfer', label: 'Pindah Dana' },
        ]}
        selected={mode}
        onSelect={(next: Mode) => {
          setMode(next);
          // A category of the other direction would be rejected.
          setCategory('');
        }}
      />
      <SelectField
        title={transfer ? 'Dari' : 'Wallet'}
        placeholder="Pilih wallet"
        items={props.wallets.map(option)}
        value={sourceId}
        onChange={(id) => {
          setSourceId(id);
          if (id === targetId) setTargetId('');
        }}
      />
      {transfer ? (
        <SelectField
          title="Ke"
          placeholder="Pilih tujuan"
          items={props.wallets.filter((w) => w.id !== sourceId).map(option)}
          value={targetId}
          onChange={setTargetId}
        />
      ) : (
        <SelectField
          title="Kategori"
          placeholder="Pilih kategori"
          items={categoryOptions(custom, mode, CATEGORIES)}
          value={category}
          onChange={setCategory}
        />
      )}
      {!!hint && <Text style={common.muted}>{hint}</Text>}
      {customError && !transfer && <ErrorText>Kategori buatan sendiri gagal dimuat.</ErrorText>}
      <MoneyField label="Nominal" value={amount} onChange={setAmount} />
      {!cash && <DateField showLabel title="Tanggal" value={date} onChange={setDate} />}
      <Field label="Catatan (opsional)" maxLength={255} value={note} onChangeText={setNote} placeholder="Contoh: bayar listrik bulan ini" />
      {negative && (
        <AlertInfo severity="warn" icon="warning" description={`Saldo ${source.name} akan minus. Laci kasir bisa menolak catatan ini.`} />
      )}
      {!!error && <ErrorText assertive>{error}</ErrorText>}
    </Sheet>
  );
}
