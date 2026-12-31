import { useState } from 'react';
import { Text } from 'react-native';

import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { FormFooter } from '../../../components/FormFooter';
import { InfoRow } from '../../../components/InfoRow';
import { MoneyField } from '../../../components/MoneyField';
import { Sheet } from '../../../components/Sheet';
import { useAuth } from '../../../helpers/auth';
import { rupiah } from '../../../helpers/format';
import { retryMessage, useClientRef } from '../../../helpers/useClientRef';
import { common } from '../../../styles/common';
import type { Wallet } from '../services/api';

/** "Sesuaikan Saldo": the user enters what is there, the server records the difference. */
export function AdjustBalanceSheet(props: { wallet: Wallet; onSaved: (notice: string) => void; onClose: () => void }) {
  const { request } = useAuth();
  const { wallet } = props;
  const clientRef = useClientRef();
  const [actual, setActual] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setBusy(true);
    setError('');
    const body = { actual_balance: actual, note: note.trim() || undefined };
    try {
      const saved = await request<{ entry: unknown }>(`/wallets/${wallet.id}/adjust`, {
        method: 'POST',
        body: { ...body, client_ref: clientRef(body) },
      });
      props.onSaved(saved.entry ? 'Saldo disesuaikan.' : 'Saldo sudah cocok, tidak ada yang dicatat.');
    } catch (e) {
      setError(retryMessage(e));
      setBusy(false);
    }
  };

  return (
    <Sheet
      title="Sesuaikan Saldo"
      busy={busy}
      busyLabel="Menyimpan..."
      onClose={props.onClose}
      footer={<FormFooter busy={busy} disabled={actual === null} onCancel={props.onClose} onSubmit={save} />}
    >
      <Text style={common.message}>Isi uang yang benar-benar ada di {wallet.name}. Selisihnya dicatat otomatis.</Text>
      <InfoRow label="Saldo tercatat" value={rupiah(wallet.balance)} valueStyle={common.bold} />
      <MoneyField label="Saldo sebenarnya" value={actual} onChange={setActual} />
      <Field label="Catatan (opsional)" maxLength={255} value={note} onChangeText={setNote} placeholder="Contoh: hasil hitung uang malam ini" />
      {!!error && <ErrorText assertive>{error}</ErrorText>}
    </Sheet>
  );
}
