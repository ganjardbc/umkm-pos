import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { SelectField } from '../../../components/SelectField';
import { Sheet } from '../../../components/Sheet';
import { Tabs } from '../../../components/Tabs';
import { useAuth } from '../../../helpers/auth';
import { rupiah } from '../../../helpers/format';
import { toNumber } from '../../../helpers/number';
import { lostAnswer } from '../../../services/api';
import { common } from '../../../styles/common';
import { uuid } from '../../cashier/helpers/cart';
import { categoryHint, categoryOptions, categoryPayload, isTransfer, type CustomCategory, type Direction } from '../helpers/categories';

type Wallet = { id: string; name: string; type: string };

/** Money in or out of one drawer. The form stays filled when the server refuses. */
export function CashEntryForm({
  walletId,
  initialType = 'in',
  onDone,
  onClose,
}: {
  walletId: string;
  initialType?: Direction;
  onDone: () => void;
  onClose: () => void;
}) {
  const { outlet, request } = useAuth();
  const [type, setType] = useState<Direction>(initialType);
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [destination, setDestination] = useState('');
  const [custom, setCustom] = useState<CustomCategory[]>([]);
  const [targets, setTargets] = useState<Wallet[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Kept across retries of the same entry, so a lost answer cannot record it twice.
  const clientRef = useRef('');
  const transfer = isTransfer(category, custom);

  useEffect(() => {
    clientRef.current = '';
  }, [type, category, amount, note, destination]);

  useEffect(() => {
    // Without these the built-in categories still work.
    request<CustomCategory[]>('/entry-categories').then(setCustom).catch(() => {});
    request<Wallet[]>(`/wallets?outlet_id=${outlet?.id}`)
      .then((list) => {
        const banks = list.filter((w) => w.type !== 'cash');
        setTargets(banks);
        setDestination(banks[0]?.id ?? '');
      })
      .catch(() => {});
  }, []);

  const save = async () => {
    setBusy(true);
    setError('');
    clientRef.current ||= uuid();
    try {
      await request(`/wallets/${walletId}/entries`, {
        method: 'POST',
        body: {
          direction: type,
          ...categoryPayload(category, custom),
          amount: toNumber(amount),
          ...(note.trim() && { note: note.trim() }),
          ...(transfer && { to_wallet_id: destination }),
          client_ref: clientRef.current,
        },
      });
      onDone();
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      setError(lostAnswer(e) ? `${message} Tekan Simpan lagi; catatan tidak akan dobel.` : message);
      setBusy(false);
    }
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
            disabled={busy || !toNumber(amount) || !category || (transfer && !destination)}
            onPress={save}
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
          setCategory('');
        }}
      />
      <SelectField title="Kategori" placeholder="Pilih kategori" items={categoryOptions(custom, type)} value={category} onChange={setCategory} />
      {!!categoryHint(category, custom) && <Text style={common.muted}>{categoryHint(category, custom)}</Text>}
      {transfer &&
        (targets.length ? (
          <SelectField
            title="Tujuan"
            placeholder="Pilih rekening"
            items={targets.map((w) => ({ id: w.id, label: w.name }))}
            value={destination}
            onChange={setDestination}
          />
        ) : (
          <ErrorText>Belum ada rekening tujuan. Tambahkan di menu Kas & Rekening.</ErrorText>
        ))}
      <Field
        label="Nominal (Rp)"
        keyboardType="number-pad"
        placeholder="Rp0"
        onChangeText={(text) => setAmount(text.replace(/\D/g, ''))}
        value={amount ? rupiah(amount) : ''}
      />
      <Field label="Catatan (opsional)" maxLength={255} onChangeText={setNote} value={note} />
      {!!error && <ErrorText assertive>{error}</ErrorText>}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  footerRow: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
});
