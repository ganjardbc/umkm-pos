import { useState } from 'react';
import { Text } from 'react-native';

import { ErrorText } from '../../../components/ErrorText';
import { FormFooter } from '../../../components/FormFooter';
import { InfoRow } from '../../../components/InfoRow';
import { Sheet } from '../../../components/Sheet';
import { useAuth } from '../../../helpers/auth';
import { rupiah } from '../../../helpers/format';
import { common } from '../../../styles/common';
import type { PurchaseDetail, Spending } from '../services/api';
import { SpendingPicker } from './SpendingPicker';

/** Counts money already recorded as stock spending toward this debt. */
export function LinkSpendingSheet(props: {
  purchase: PurchaseDetail;
  entries: Spending[];
  onSaved: (purchase: PurchaseDetail, notice: string) => void;
  onClose: () => void;
}) {
  const { request } = useAuth();
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      // A second send is refused by the server: a linked entry cannot be linked again.
      props.onSaved(
        await request<PurchaseDetail>(`/purchases/${props.purchase.id}/link-spending`, { method: 'POST', body: { entry_ids: selected } }),
        'Catatan belanja dihubungkan.',
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <Sheet
      title="Hubungkan Catatan Belanja"
      busy={busy}
      busyLabel="Menyimpan..."
      onClose={props.onClose}
      footer={<FormFooter title="Hubungkan" busy={busy} disabled={!selected.length} onCancel={props.onClose} onSubmit={save} />}
    >
      <Text style={common.message}>
        Pilih belanja stok yang sudah tercatat dan ternyata untuk pembelian ini. Utangnya berkurang tanpa uang keluar lagi.
      </Text>
      <InfoRow label="Sisa utang" value={rupiah(props.purchase.debt)} valueStyle={common.bold} />
      <SpendingPicker entries={props.entries} selected={selected} onChange={setSelected} />
      {!!error && <ErrorText assertive>{error}</ErrorText>}
    </Sheet>
  );
}
