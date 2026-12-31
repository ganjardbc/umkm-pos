import { useState } from 'react';
import { Text } from 'react-native';

import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { FormFooter } from '../../../components/FormFooter';
import { Sheet } from '../../../components/Sheet';
import { useAuth } from '../../../helpers/auth';
import { rupiah } from '../../../helpers/format';
import { ApiError } from '../../../services/api';
import { common } from '../../../styles/common';
import type { PurchaseDetail } from '../services/api';

export type Corrected = PurchaseDetail & { cost_kept: string[] };

export function CancelPurchaseSheet(props: {
  purchase: PurchaseDetail;
  onSaved: (purchase: Corrected, notice: string) => void;
  onClose: () => void;
}) {
  const { request } = useAuth();
  const { purchase } = props;
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      // A second send is refused by the server: it is already cancelled.
      props.onSaved(
        await request<Corrected>(`/purchases/${purchase.id}/cancel`, { method: 'POST', body: { reason: reason.trim() } }),
        'Pembelian dibatalkan.',
      );
    } catch (e) {
      setError(
        e instanceof ApiError && e.status === 403
          ? 'Pembelian ini dibayar dari rekening yang tidak bisa kamu ubah. Minta pemilik untuk membatalkannya.'
          : e instanceof Error ? e.message : String(e),
      );
      setBusy(false);
    }
  };

  return (
    <Sheet
      title="Batalkan Pembelian"
      busy={busy}
      busyLabel="Membatalkan..."
      onClose={props.onClose}
      footer={
        <FormFooter danger title="Ya, Batalkan" cancelTitle="Tidak" busy={busy} disabled={!reason.trim()} onCancel={props.onClose} onSubmit={save} />
      }
    >
      <Text style={common.message}>
        Stok barang dikurangi lagi{purchase.paid ? `, dan pembayaran ${rupiah(purchase.paid)} dikoreksi` : ''}. Pembelian yang
        dibatalkan tidak bisa dipulihkan.
      </Text>
      {!!purchase.paid && (
        <Text style={common.message}>
          Saldo asal uangnya naik lagi, kecuali sudah dihitung sejak pembayaran, misalnya kasirnya sudah ditutup.
        </Text>
      )}
      <Field label="Alasan" maxLength={255} value={reason} onChangeText={setReason} placeholder="Contoh: salah catat jumlah" />
      {!!error && <ErrorText assertive>{error}</ErrorText>}
    </Sheet>
  );
}
