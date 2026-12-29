import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { DateRangeField } from '../../../components/DateRangeField';
import { FilterChips } from '../../../components/FilterChips';
import { SelectField } from '../../../components/SelectField';
import { Sheet } from '../../../components/Sheet';
import type { Range } from '../../../helpers/calendar';
import { colors, font } from '../../../styles/theme';

export type TransactionFilters = {
  paymentMethod: string;
  orderSource: string;
  tableId: string;
  period: Range;
};

export const EMPTY_TRANSACTION_FILTERS: TransactionFilters = {
  paymentMethod: '',
  orderSource: '',
  tableId: '',
  period: { from: null, to: null },
};

export const PAYMENT_FILTERS = [
  { value: '', label: 'Semua' },
  { value: 'pending', label: 'Belum Dibayar' },
  { value: 'cash', label: 'Tunai' },
  { value: 'qris', label: 'QRIS' },
  { value: 'debit', label: 'Debit' },
  { value: 'e-wallet', label: 'E-Wallet' },
];

export const SOURCE_FILTERS = [
  { value: '', label: 'Semua' },
  { value: 'pos', label: 'Kasir (POS)' },
  { value: 'customer_catalog', label: 'QR Menu' },
];

export type TableOption = { id: string; name: string };

export function TransactionFilterSheet({
  value,
  tables,
  onApply,
  onClose,
}: {
  value: TransactionFilters;
  tables: TableOption[];
  onApply: (next: TransactionFilters) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<TransactionFilters>(value);

  const reset = () => {
    onApply(EMPTY_TRANSACTION_FILTERS);
    onClose();
  };

  const apply = () => {
    onApply(draft);
    onClose();
  };

  return (
    <Sheet
      title="Filter Transaksi"
      onClose={onClose}
      footer={
        <View style={styles.footerRow}>
          <Button title="Reset" variant="secondary" onPress={reset} style={styles.flexBtn} />
          <Button title="Terapkan" onPress={apply} style={styles.flexBtn} />
        </View>
      }
    >
      <View style={styles.field}>
        <Text style={styles.label}>Periode Tanggal</Text>
        <DateRangeField
          title="Pilih Periode"
          value={draft.period}
          onChange={(period) => setDraft((prev) => ({ ...prev, period }))}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Pembayaran</Text>
        <FilterChips
          items={PAYMENT_FILTERS}
          selected={draft.paymentMethod}
          onSelect={(paymentMethod) => setDraft((prev) => ({ ...prev, paymentMethod }))}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Sumber Pesanan</Text>
        <FilterChips
          items={SOURCE_FILTERS}
          selected={draft.orderSource}
          onSelect={(orderSource) => setDraft((prev) => ({ ...prev, orderSource }))}
        />
      </View>

      {tables.length > 0 && (
        <SelectField
          title="Meja"
          items={[{ id: 'all', label: 'Semua Meja' }, ...tables.map((t) => ({ id: t.id, label: t.name }))]}
          value={draft.tableId || 'all'}
          onChange={(id) => setDraft((prev) => ({ ...prev, tableId: id === 'all' ? '' : id }))}
        />
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  label: {
    fontSize: font.caption,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  footerRow: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
});
