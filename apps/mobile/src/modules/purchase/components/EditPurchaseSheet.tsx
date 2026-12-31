import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { DateField } from '../../../components/DateField';
import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { FormFooter } from '../../../components/FormFooter';
import { InfoRow } from '../../../components/InfoRow';
import { MoneyField } from '../../../components/MoneyField';
import { SelectField } from '../../../components/SelectField';
import { Sheet } from '../../../components/Sheet';
import { useAuth } from '../../../helpers/auth';
import { ymd } from '../../../helpers/calendar';
import { localDay, rupiah } from '../../../helpers/format';
import { common } from '../../../styles/common';
import { nextCost, totalOf } from '../helpers/purchase';
import { activeSuppliers, type PurchaseDetail } from '../services/api';
import type { Corrected } from './CancelPurchaseSheet';

/** Corrects a purchase: supplier, papers and prices. Quantities need a cancel. */
export function EditPurchaseSheet(props: {
  purchase: PurchaseDetail;
  onSaved: (purchase: Corrected, notice: string) => void;
  onClose: () => void;
}) {
  const { request } = useAuth();
  const { purchase } = props;
  const [suppliers, setSuppliers] = useState(purchase.supplier ? [{ id: purchase.supplier.id, label: purchase.supplier.name }] : []);
  const [supplierId, setSupplierId] = useState(purchase.supplier?.id ?? '');
  const [invoiceNo, setInvoiceNo] = useState(purchase.invoice_no ?? '');
  const [note, setNote] = useState(purchase.note ?? '');
  const [dueOn, setDueOn] = useState(purchase.due_on ? localDay(purchase.due_on) : null);
  const [prices, setPrices] = useState(() => purchase.items.map((item) => ({ ...item, subtotal: item.subtotal as number | null })));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    // The current supplier stays selectable, even when no longer active.
    activeSuppliers(request)
      .then((active) =>
        setSuppliers((current) => [
          ...current,
          ...active.filter((s) => s.id !== purchase.supplier?.id).map((s) => ({ id: s.id, label: s.name })),
        ]),
      )
      .catch(() => setError('Daftar supplier gagal dimuat.'));
  }, []);

  const total = totalOf(prices);
  const unpaid = total > purchase.paid;

  const save = async () => {
    setBusy(true);
    setError('');
    // Only prices the user changed, so a colleague's correction is not undone.
    const changed = prices.filter((item, i) => item.subtotal !== purchase.items[i].subtotal);
    try {
      const saved = await request<Corrected>(`/purchases/${purchase.id}`, {
        method: 'PATCH',
        body: {
          supplier_id: supplierId || null,
          invoice_no: invoiceNo,
          note,
          // Hidden once paid; what was agreed stays on record.
          due_on: unpaid ? (dueOn ? ymd(dueOn) : null) : undefined,
          items: changed.map((item) => ({ id: item.id, subtotal: item.subtotal })),
        },
      });
      props.onSaved(saved, 'Pembelian diubah.');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <Sheet
      title="Ubah Pembelian"
      busy={busy}
      busyLabel="Menyimpan..."
      onClose={props.onClose}
      footer={<FormFooter busy={busy} disabled={prices.some((p) => p.subtotal === null)} onCancel={props.onClose} onSubmit={save} />}
    >
      <SelectField
        searchable
        title="Supplier"
        items={[{ id: '', label: 'Tanpa supplier' }, ...suppliers]}
        value={supplierId}
        onChange={setSupplierId}
      />
      <Field label="No. nota (opsional)" maxLength={60} value={invoiceNo} onChangeText={setInvoiceNo} />
      {unpaid && (
        <DateField
          showLabel
          title="Jatuh tempo (opsional)"
          value={dueOn}
          min={localDay(purchase.purchased_on)}
          onChange={setDueOn}
          onClear={() => setDueOn(null)}
        />
      )}
      <Field label="Catatan (opsional)" maxLength={255} value={note} onChangeText={setNote} />
      <View style={{ gap: 2 }}>
        <Text accessibilityRole="header" style={common.bold}>Barang</Text>
        <Text style={common.muted}>Jumlah barang tidak bisa diubah. Bila jumlahnya salah, batalkan lalu catat ulang.</Text>
      </View>
      {prices.map((item, i) => {
        const cost =
          item.subtotal === purchase.items[i].subtotal
            ? item.cost_after
            : nextCost({ qty: item.qty, subtotal: item.subtotal, basis: { cost: item.cost_before, stock: item.stock_before } });
        return (
          <View key={item.id} style={{ gap: 4 }}>
            <MoneyField
              label={`${item.product_name} (${item.qty} buah), total dibayar`}
              value={item.subtotal}
              onChange={(subtotal) => setPrices((all) => all.map((p) => (p.id === item.id ? { ...p, subtotal } : p)))}
            />
            {cost !== null && cost !== item.cost_after && (
              <Text style={common.muted}>Modal {rupiah(item.cost_after)} → {rupiah(cost)}</Text>
            )}
          </View>
        );
      })}
      <InfoRow label="Total" value={rupiah(total)} valueStyle={common.bold} />
      {!!error && <ErrorText assertive>{error}</ErrorText>}
    </Sheet>
  );
}
