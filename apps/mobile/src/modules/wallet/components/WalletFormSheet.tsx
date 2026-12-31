import { useState } from 'react';

import { AlertInfo } from '../../../components/AlertInfo';
import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { FormFooter } from '../../../components/FormFooter';
import { SelectField } from '../../../components/SelectField';
import { Sheet } from '../../../components/Sheet';
import { SwitchCard } from '../../../components/SwitchCard';
import { useAuth } from '../../../helpers/auth';
import { lostAnswer } from '../../../services/api';
import { WALLET_TYPES } from '../helpers/categories';
import type { Wallet, WalletType } from '../services/api';

/** Adds a wallet, or edits `wallet`. */
export function WalletFormSheet(props: {
  wallet?: Wallet;
  onSaved: (notice: string) => void;
  onClose: () => void;
}) {
  const { outlet, request } = useAuth();
  const { wallet } = props;
  const [name, setName] = useState(wallet?.name ?? '');
  const [type, setType] = useState<WalletType>(wallet?.type ?? 'bank');
  const [shared, setShared] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // The API enforces this too; hiding the choice just avoids a sure refusal.
  const isOwner = !!outlet?.role.split(', ').includes('owner');

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      await request(wallet ? `/wallets/${wallet.id}` : '/wallets', {
        method: wallet ? 'PATCH' : 'POST',
        body: {
          name: name.trim(),
          type,
          // No outlet: shared by every outlet.
          ...(!wallet && !(shared && type !== 'cash') && { outlet_id: outlet?.id }),
        },
      });
      props.onSaved('Wallet tersimpan.');
    } catch (e) {
      // Adding is not idempotent: show the list before the user tries again.
      if (!wallet && lostAnswer(e)) return props.onSaved('Jawaban server tidak diterima. Cek daftar di bawah sebelum menambah lagi.');
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <Sheet
      title={wallet ? 'Ubah Wallet' : 'Tambah Wallet'}
      busy={busy}
      busyLabel="Menyimpan..."
      onClose={props.onClose}
      footer={<FormFooter busy={busy} disabled={!name.trim()} onCancel={props.onClose} onSubmit={save} />}
    >
      <Field label="Nama" maxLength={100} value={name} onChangeText={setName} placeholder="Contoh: BCA Toko" />
      <SelectField title="Jenis" items={WALLET_TYPES} value={type} onChange={(id) => setType(id as WalletType)} />
      {!wallet && isOwner && type !== 'cash' && (
        <SwitchCard title="Dipakai bersama semua outlet" value={shared} onValueChange={setShared} />
      )}
      {!wallet && type === 'cash' && (
        <AlertInfo
          severity="warn"
          icon="warning"
          description="Bila outlet punya lebih dari satu laci, setiap perangkat harus memilih lacinya sebelum berjualan."
        />
      )}
      {!!error && <ErrorText assertive>{error}</ErrorText>}
    </Sheet>
  );
}
