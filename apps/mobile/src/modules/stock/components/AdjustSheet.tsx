import { useState } from 'react';
import { Alert, Modal, ScrollView, Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Field } from '../../../components/Field';
import { FilterChips } from '../../../components/FilterChips';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { useAuth } from '../../../helpers/auth';
import { toNumber } from '../../../helpers/number';
import { lostAnswer } from '../../../services/api';
import { common } from '../../../styles/common';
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
    Alert.alert('Konfirmasi Penyesuaian Stok', `Sesuaikan stok ${props.product.name} dari ${stock} menjadi ${next}?`, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Konfirmasi', onPress: save },
    ]);

  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={() => { if (!busy) props.onClose(); }}>
      <ScrollView contentContainerStyle={[common.screen, { flex: 0 }]} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <LoadingOverlay visible={busy} label="Menyimpan..." />
        <Text accessibilityRole="header" style={common.title}>Sesuaikan Stok</Text>
        <Text style={common.productName}>{props.product.name}</Text>
        <Text style={common.message}>Stok saat ini: {stock}</Text>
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
        </View>
        <Field label="Catatan (opsional)" maxLength={255} value={note} onChangeText={setNote} />
        {qty > 0 && (
          <Text style={valid ? common.message : common.error}>
            {valid ? `Stok menjadi ${next}` : 'Jumlah melebihi stok saat ini.'}
          </Text>
        )}
        {!!error && <Text accessibilityLiveRegion="polite" style={common.error}>{error}</Text>}
        <Button title={busy ? 'Menyimpan...' : 'Simpan'} disabled={busy || !valid} onPress={confirm} />
        <Button title="Batal" variant="text" disabled={busy} onPress={props.onClose} />
      </ScrollView>
    </Modal>
  );
}
