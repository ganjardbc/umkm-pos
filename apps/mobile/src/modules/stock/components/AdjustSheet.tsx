import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { showConfirm } from '../../../components/ConfirmDialog';
import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { FilterChips } from '../../../components/FilterChips';
import { Sheet } from '../../../components/Sheet';
import { useAuth } from '../../../helpers/auth';
import { toNumber } from '../../../helpers/number';
import { lostAnswer } from '../../../services/api';
import { common } from '../../../styles/common';
import { CREATE as PURCHASE_CREATE } from '../../purchase/services/rbac';
import type { Product } from '../../cashier/helpers/cart';
import { canAdjust, changeQty, REASONS, type Direction } from '../helpers/adjust';

/** Mount only while a product is being adjusted, so the form starts fresh each time. */
export function AdjustSheet(props: {
  product: Product;
  onSaved: (stock: number) => void;
  /** The answer never arrived, so the change may or may not be saved. */
  onUnknown: () => void;
  onClose: () => void;
}) {
  const { outlet, request } = useAuth();
  const [direction, setDirection] = useState<Direction>('increase');
  const [qty, setQty] = useState(0);
  const [reason, setReason] = useState('restock');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const stock = props.product.stock_qty;
  const next = stock + changeQty(direction, qty);
  const valid = canAdjust(stock, direction, qty);

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const { outlet_inventory } = await request<{ outlet_inventory: { stock_qty: number } }>('/stock/adjust', {
        method: 'POST',
        body: {
          outlet_id: outlet?.id,
          product_id: props.product.id,
          change_qty: changeQty(direction, qty),
          reason,
          note: note.trim() || undefined,
        },
      });
      props.onSaved(outlet_inventory.stock_qty);
    } catch (e) {
      // Not idempotent: sending again after a lost answer would apply the change twice.
      if (lostAnswer(e)) return props.onUnknown();
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  const confirm = () =>
    showConfirm({
      title: 'Konfirmasi Penyesuaian Stok',
      message: `Sesuaikan stok ${props.product.name} dari ${stock} menjadi ${next}?`,
      confirmText: 'Konfirmasi',
      onConfirm: save,
    });

  return (
    <Sheet
      title="Sesuaikan Stok"
      subtitle={`${props.product.name} · Stok saat ini: ${stock}`}
      busy={busy}
      busyLabel="Menyimpan..."
      onClose={props.onClose}
      footer={
        <View style={styles.footerRow}>
          <Button title="Batal" variant="secondary" disabled={busy} onPress={props.onClose} style={styles.flexBtn} />
          <Button title={busy ? 'Menyimpan...' : 'Simpan'} disabled={busy || !valid} onPress={confirm} style={styles.flexBtn} />
        </View>
      }
    >
      <FilterChips
        items={[
          { value: 'increase', label: 'Tambah Stok' },
          { value: 'decrease', label: 'Kurangi Stok' },
        ]}
        selected={direction}
        onSelect={(value: Direction) => {
          setDirection(value);
          setReason(REASONS[value][0].value);
        }}
      />
      <Field label="Jumlah Perubahan" keyboardType="number-pad" maxLength={6} value={qty ? String(qty) : ''} onChangeText={(text) => setQty(toNumber(text))} />
      <View style={{ gap: 8 }}>
        <Text style={common.label}>Alasan</Text>
        <FilterChips items={REASONS[direction]} selected={reason} onSelect={setReason} />
        {reason === 'restock' && outlet?.permissions.includes(PURCHASE_CREATE) && (
          <Text style={common.muted}>
            Barang yang dibeli sebaiknya dicatat di menu Pembelian, supaya harga modal dan uangnya ikut tercatat.
          </Text>
        )}
      </View>
      <Field label="Catatan (opsional)" maxLength={255} value={note} onChangeText={setNote} />
      {qty > 0 && (
        <Text style={valid ? common.message : common.error}>
          {valid ? `Stok menjadi ${next}` : 'Jumlah melebihi stok saat ini.'}
        </Text>
      )}
      {!!error && <ErrorText>{error}</ErrorText>}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  footerRow: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
});
