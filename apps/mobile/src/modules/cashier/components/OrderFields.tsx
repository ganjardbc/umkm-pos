import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { ErrorText } from '../../../components/ErrorText';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { useAuth } from '../../../helpers/auth';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Field } from '../../../components/Field';
import { Icon } from '../../../components/Icon';
import { PickerModal } from '../../../components/PickerModal';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';
import { CUSTOMER_CREATE, CUSTOMER_READ, TABLE_READ } from '../../transaction/services/rbac';
import { lostAnswer } from '../../../services/api';
import { useCart } from '../stores/cart-context';

type Table = { id: string; name: string; code?: string | null };
type Customer = { id: string; name: string; phone?: string | null };

/** Icon only, so the label is spoken. hitSlop keeps the 44pt touch target. */
function AddButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={7} onPress={onPress} style={[common.round, { width: 30, height: 30 }]}>
      <Icon name="plus" size={12} color={colors.primary} />
    </Pressable>
  );
}

/** Optional table and customer of the order; each is hidden without its permission. */
export function OrderFields() {
  const { outlet, request } = useAuth();
  const { table, customer, setTable, setCustomer } = useCart();
  const can = (code: string) => !!outlet?.permissions.includes(code);
  const [tables, setTables] = useState<Table[]>([]);
  const [picking, setPicking] = useState<'table' | 'customer' | null>(null);
  const [search, setSearch] = useState('');
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [tablesError, setTablesError] = useState('');
  const [searchError, setSearchError] = useState('');
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);
  // Bumped to search again.
  const [attempt, setAttempt] = useState(0);
  const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

  const loadTables = () => {
    if (!can(TABLE_READ)) return;
    setTablesError('');
    request<Table[]>(`/outlets/${outlet?.id}/tables?active_only=true`)
      .then(setTables)
      .catch((e) => setTablesError(message(e)));
  };

  useEffect(loadTables, [outlet?.id]);

  useEffect(() => {
    if (picking !== 'customer') return;
    let stale = false;
    setSearchError('');
    const timer = setTimeout(() => {
      request<{ data: Customer[] }>(`/customers?limit=20&search=${encodeURIComponent(search)}`)
        .then(({ data }) => !stale && setCustomers(data))
        .catch((e) => !stale && setSearchError(message(e)));
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [picking, search, attempt]);

  const create = async () => {
    setCreating(true);
    setCreateError('');
    try {
      const created = await request<Customer>('/customers', { method: 'POST', body: { name: search.trim() } });
      setCustomer({ id: created.id, name: created.name });
      setPicking(null);
    } catch (e) {
      // Not idempotent: after a lost answer, show the list before the cashier adds again.
      if (lostAnswer(e)) {
        setCreateError('Jawaban server tidak diterima. Cek daftar di bawah sebelum menambah lagi.');
        setAttempt((n) => n + 1);
      } else setCreateError(message(e));
    }
    setCreating(false);
  };

  if (!tables.length && !tablesError && !can(CUSTOMER_READ)) return null;

  return (
    <Card>
      {!!tables.length && (
        <View style={common.between}>
          <Text style={[common.message, { flex: 1 }]}>Meja: {table?.name ?? '-'}</Text>
          {table && <Button small title="Hapus" variant="text" onPress={() => setTable(null)} />}
          <AddButton label="Pilih meja" onPress={() => setPicking('table')} />
        </View>
      )}
      {can(CUSTOMER_READ) && (
        <View style={common.between}>
          <Text style={[common.message, { flex: 1 }]}>Pelanggan: {customer?.name ?? '-'}</Text>
          {customer && <Button small title="Hapus" variant="text" onPress={() => setCustomer(null)} />}
          <AddButton label="Pilih pelanggan" onPress={() => setPicking('customer')} />
        </View>
      )}
      {!!tablesError && <ErrorRetry message={`Gagal memuat meja. ${tablesError}`} onRetry={loadTables} />}
      {picking === 'table' && (
        <PickerModal
          title="Pilih meja"
          selected={table?.id}
          confirmTitle="Pakai Meja Ini"
          items={tables.map((t) => ({ id: t.id, label: t.name, hint: t.code ?? undefined }))}
          onClose={() => setPicking(null)}
          onPick={(id) => {
            const found = tables.find((t) => t.id === id);
            if (found) setTable({ id, name: found.name });
            setPicking(null);
          }}
        />
      )}
      {picking === 'customer' && (
        <PickerModal
          title="Pilih pelanggan"
          selected={customer?.id}
          confirmTitle="Pakai Pelanggan Ini"
          items={customers?.map((c) => ({ id: c.id, label: c.name, hint: c.phone ?? undefined })) ?? null}
          error={searchError ? { message: searchError, onRetry: () => setAttempt((n) => n + 1) } : undefined}
          onClose={() => setPicking(null)}
          onPick={(id) => {
            const found = customers?.find((c) => c.id === id);
            if (found) setCustomer({ id, name: found.name });
            setPicking(null);
          }}
          header={
            <>
              <Field
                label="Cari nama atau telepon"
                onChangeText={(text) => {
                  setSearch(text);
                  setCreateError('');
                }}
                value={search}
              />
              {can(CUSTOMER_CREATE) && !!search.trim() && (
                <Button title={`Tambah "${search.trim()}"`} variant="outline" disabled={creating} onPress={create} />
              )}
              {!!createError && <ErrorText>{createError}</ErrorText>}
              <LoadingOverlay visible={creating} label="Menyimpan..." />
            </>
          }
        />
      )}
    </Card>
  );
}
