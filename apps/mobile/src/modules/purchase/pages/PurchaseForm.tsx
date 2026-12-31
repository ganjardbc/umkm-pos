import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { AlertInfo } from '../../../components/AlertInfo';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { DateField } from '../../../components/DateField';
import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { FilterChips } from '../../../components/FilterChips';
import { InfoRow } from '../../../components/InfoRow';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { MoneyField } from '../../../components/MoneyField';
import { Screen } from '../../../components/Screen';
import { SelectField } from '../../../components/SelectField';
import { useAuth } from '../../../helpers/auth';
import { ymd } from '../../../helpers/calendar';
import { rupiah } from '../../../helpers/format';
import { toNumber } from '../../../helpers/number';
import { retryMessage, useClientRef } from '../../../helpers/useClientRef';
import { common } from '../../../styles/common';
import { occurredAt } from '../../wallet/helpers/categories';
import { getBalances, type Wallet } from '../../wallet/services/api';
import { CREATE as WALLET_CREATE } from '../../wallet/services/rbac';
import { PaymentFields } from '../components/PaymentFields';
import { ProductPickerSheet } from '../components/ProductPickerSheet';
import { SpendingPicker } from '../components/SpendingPicker';
import { SupplierFormSheet } from '../components/SupplierFormSheet';
import { missing, nextCost, restOf, totalOf, unitCost, type CostBasis, type DraftItem, type PayMode } from '../helpers/purchase';
import { activeSuppliers, type Spending, type Supplier } from '../services/api';
import { CREATE } from '../services/rbac';

// The API's limit.
const MAX_ITEMS = 100;

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Catat Pembelian: what came in, and how it is paid. */
export default function PurchaseForm() {
  const { outlet, request } = useAuth();
  const clientRef = useClientRef();
  const canPay = !!outlet?.permissions.includes(WALLET_CREATE);

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [supplierId, setSupplierId] = useState('');
  const [date, setDate] = useState(() => new Date());
  const [invoiceNo, setInvoiceNo] = useState('');
  const [note, setNote] = useState('');
  const [items, setItems] = useState<DraftItem[]>([]);
  const [mode, setMode] = useState<PayMode>(canPay ? 'full' : 'credit');
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [walletId, setWalletId] = useState('');
  const [partialAmount, setPartialAmount] = useState<number | null>(null);
  const [paidOn, setPaidOn] = useState(() => new Date());
  const [dueOn, setDueOn] = useState<Date | null>(null);
  // Shopping already recorded from Kas & Rekening or the drawer on the same day.
  const [unlinked, setUnlinked] = useState<Spending[]>([]);
  const [entryIds, setEntryIds] = useState<string[]>([]);
  const [picking, setPicking] = useState(false);
  const [addingSupplier, setAddingSupplier] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  // Errors show from the first attempt to save, then follow the input.
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const day = ymd(date);
  const latestDay = useRef(day);

  useEffect(() => {
    activeSuppliers(request).then(setSuppliers).catch((e) => setLoadError(`Supplier gagal dimuat. ${message(e)}`));
    if (canPay && outlet) {
      getBalances(request, outlet.id).then(setWallets).catch((e) => setLoadError(`Laci dan rekening gagal dimuat. ${message(e)}`));
    }
  }, []);

  useEffect(() => {
    latestDay.current = day;
    setUnlinked([]);
    setEntryIds([]);
    request<Spending[]>(`/purchases/unlinked-spending?outlet_id=${outlet?.id}&date_from=${day}&date_to=${day}`)
      .then((found) => {
        if (latestDay.current === day) setUnlinked(found);
      })
      .catch((e) => setLoadError(`Belanja yang sudah tercatat gagal diperiksa. ${message(e)}`));
  }, [day]);

  if (!outlet?.permissions.includes(CREATE)) return <Redirect href="/" />;

  const total = totalOf(items);
  const linked = unlinked.reduce((sum, e) => sum + (entryIds.includes(e.id) ? e.amount : 0), 0);
  const rest = restOf(total, linked);
  const settled = linked > 0 && rest === 0;
  const paying = settled || mode === 'credit' ? 0 : mode === 'full' ? Math.max(rest, 0) : (partialAmount ?? 0);
  const errors = submitted ? missing({ mode, supplierId, items, walletId, partialAmount, linked }) : {};

  const update = (productId: string, patch: Partial<DraftItem>) =>
    setItems((all) => all.map((i) => (i.product_id === productId ? { ...i, ...patch } : i)));

  const add = ({ id, name }: { id: string; name: string }) => {
    setPicking(false);
    if (items.length >= MAX_ITEMS) return setError(`Paling banyak ${MAX_ITEMS} jenis barang per pembelian.`);
    setItems((all) => [...all, { product_id: id, name, qty: null, subtotal: null, basis: null }]);
    request<CostBasis>(`/purchases/cost?product_id=${id}`)
      .then((basis) => update(id, { basis }))
      // Only the preview of the new cost is lost.
      .catch(() => {});
  };

  const save = async () => {
    setSubmitted(true);
    setError('');
    if (Object.keys(missing({ mode, supplierId, items, walletId, partialAmount, linked })).length) {
      return setError('Periksa isian yang ditandai merah.');
    }
    setBusy(true);
    const cash = wallets.find((w) => w.id === walletId)?.type === 'cash';
    const body = {
      outlet_id: outlet.id,
      supplier_id: supplierId || undefined,
      purchased_on: day,
      due_on: mode !== 'full' && dueOn ? ymd(dueOn) : undefined,
      invoice_no: invoiceNo.trim() || undefined,
      note: note.trim() || undefined,
      items: items.map((i) => ({ product_id: i.product_id, qty: i.qty, subtotal: i.subtotal })),
      entry_ids: entryIds.length ? entryIds : undefined,
      payment:
        settled || mode === 'credit' ? undefined : { wallet_id: walletId, amount: paying, occurred_at: occurredAt(paidOn, cash) },
    };
    try {
      const saved = await request<{ id: string }>('/purchases', { method: 'POST', body: { ...body, client_ref: clientRef(body) } });
      router.replace(`/purchases/${saved.id}`);
    } catch (e) {
      setError(retryMessage(e));
      setBusy(false);
    }
  };

  return (
    <View style={common.fill}>
      <Screen
        title="Catat Pembelian"
        footer={
          <>
            {!!error && <ErrorText assertive>{error}</ErrorText>}
            <InfoRow label="Total" value={rupiah(total)} valueStyle={common.bold} />
            <Button title="Simpan" disabled={busy} onPress={save} />
          </>
        }
      >
        {!!loadError && <ErrorText>{loadError}</ErrorText>}

        <Card>
          <SelectField
            searchable
            title="Supplier"
            items={[{ id: '', label: 'Tanpa supplier' }, ...suppliers.map((s) => ({ id: s.id, label: s.name }))]}
            value={supplierId}
            onChange={setSupplierId}
          />
          <Button small variant="outline" title="+ Supplier baru" onPress={() => setAddingSupplier(true)} />
          {!!errors.supplier && <ErrorText>{errors.supplier}</ErrorText>}
          <DateField
            showLabel
            title="Tanggal"
            value={date}
            onChange={(next) => {
              setDate(next);
              setPaidOn(next);
              if (dueOn && dueOn < next) setDueOn(null);
            }}
          />
          <Field label="No. nota (opsional)" maxLength={60} value={invoiceNo} onChangeText={setInvoiceNo} placeholder="Contoh: INV-0012" />
          <Field label="Catatan (opsional)" maxLength={255} value={note} onChangeText={setNote} />
        </Card>

        <Card>
          <View style={{ gap: 2 }}>
            <Text accessibilityRole="header" style={common.bold}>Barang</Text>
            <Text style={common.muted}>
              Isi jumlah dalam satuan jual, lalu total yang dibayar. Contoh: 2 dus isi 24 seharga Rp120.000 diisi 48 dan 120.000.
            </Text>
          </View>
          {items.map((item) => {
            const unit = unitCost(item);
            const cost = nextCost(item);
            return (
              <View key={item.product_id} style={[{ gap: 8 }, common.divided]}>
                <View style={common.between}>
                  <Text style={[common.productName, { flex: 1 }]}>{item.name}</Text>
                  <Button
                    small
                    variant="danger"
                    icon="trash"
                    title="Hapus"
                    onPress={() => setItems((all) => all.filter((i) => i.product_id !== item.product_id))}
                  />
                </View>
                <Field
                  label={`Jumlah ${item.name}`}
                  keyboardType="number-pad"
                  maxLength={7}
                  value={item.qty === null ? '' : String(item.qty)}
                  onChangeText={(text) => update(item.product_id, { qty: toNumber(text) || null })}
                  error={submitted && !item.qty ? 'Jumlah wajib diisi.' : undefined}
                />
                <MoneyField
                  label={`Total dibayar ${item.name}`}
                  value={item.subtotal}
                  onChange={(subtotal) => update(item.product_id, { subtotal })}
                  error={submitted && item.subtotal === null ? 'Total dibayar wajib diisi.' : undefined}
                />
                {unit !== null && (
                  <Text style={common.muted}>
                    {rupiah(unit)} per buah
                    {cost !== null && ` · modal ${item.basis!.cost !== cost ? `${rupiah(item.basis!.cost)} → ` : ''}${rupiah(cost)}`}
                  </Text>
                )}
              </View>
            );
          })}
          <Button variant="outline" title="+ Tambah Barang" onPress={() => setPicking(true)} />
          {!!errors.items && <ErrorText>{errors.items}</ErrorText>}
          {!!errors.lines && <ErrorText>{errors.lines}</ErrorText>}
        </Card>

        <Card>
          <View style={{ gap: 2 }}>
            <Text accessibilityRole="header" style={common.bold}>Pembayaran</Text>
            <Text style={common.muted}>Uangnya keluar dari laci atau rekening yang dipilih.</Text>
          </View>
          {!!unlinked.length && (
            <>
              <AlertInfo
                severity="warn"
                icon="warning"
                description="Sudah ada belanja stok yang tercatat pada tanggal ini. Centang kalau itu untuk pembelian ini, supaya uangnya tidak keluar dua kali."
              />
              <SpendingPicker entries={unlinked} selected={entryIds} onChange={setEntryIds} />
              {!!errors.linked && <ErrorText>{errors.linked}</ErrorText>}
              {linked > 0 && rest > 0 && <InfoRow label="Sisa yang belum dibayar" value={rupiah(rest)} />}
            </>
          )}
          {!settled && (
            <>
              <FilterChips
                items={[
                  ...(canPay
                    ? [
                        { value: 'full' as const, label: 'Lunas' },
                        { value: 'partial' as const, label: 'Sebagian' },
                      ]
                    : []),
                  { value: 'credit' as const, label: 'Tempo' },
                ]}
                selected={mode}
                onSelect={setMode}
              />
              {mode === 'partial' && (
                <MoneyField label="Jumlah dibayar sekarang" value={partialAmount} onChange={setPartialAmount} error={errors.amount} />
              )}
              {mode !== 'credit' && (
                <PaymentFields
                  wallets={wallets}
                  walletId={walletId}
                  onWallet={setWalletId}
                  date={paidOn}
                  onDate={setPaidOn}
                  amount={paying}
                />
              )}
              {!!errors.wallet && <ErrorText>{errors.wallet}</ErrorText>}
              {mode !== 'full' && (
                <DateField showLabel title="Jatuh tempo (opsional)" value={dueOn} min={date} onChange={setDueOn} onClear={() => setDueOn(null)} />
              )}
            </>
          )}
        </Card>
      </Screen>
      <LoadingOverlay visible={busy} label="Menyimpan..." />
      {picking && <ProductPickerSheet chosen={new Set(items.map((i) => i.product_id))} onPick={add} onClose={() => setPicking(false)} />}
      {addingSupplier && (
        <SupplierFormSheet
          onClose={() => setAddingSupplier(false)}
          onSaved={(supplier) => {
            setAddingSupplier(false);
            setSuppliers((all) => [...all, supplier]);
            setSupplierId(supplier.id);
          }}
        />
      )}
    </View>
  );
}
