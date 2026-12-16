import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useAuth } from '../../../helpers/auth';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Field } from '../../../components/Field';
import { Icon } from '../../../components/Icon';
import { PickerModal } from '../../../components/PickerModal';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';
import { CUSTOMER_CREATE, CUSTOMER_READ, TABLE_READ } from '../../transaction/services/rbac';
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
  const [error, setError] = useState('');
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : String(e));

  useEffect(() => {
    if (!can(TABLE_READ)) return;
    request<Table[]>(`/outlets/${outlet?.id}/tables?active_only=true`).then(setTables).catch(fail);
  }, [outlet?.id]);

  useEffect(() => {
    if (picking !== 'customer') return;
    let stale = false;
    setError('');
    const timer = setTimeout(() => {
      request<{ data: Customer[] }>(`/customers?limit=20&search=${encodeURIComponent(search)}`)
        .then(({ data }) => !stale && setCustomers(data))
        .catch(fail);
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [picking, search]);

  const create = async () => {
    try {
      const created = await request<Customer>('/customers', { method: 'POST', body: { name: search.trim() } });
      setCustomer({ id: created.id, name: created.name });
      setPicking(null);
    } catch (e) {
      fail(e);
    }
  };

  if (!tables.length && !can(CUSTOMER_READ)) return null;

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
      {!!error && !picking && <Text style={common.error}>{error}</Text>}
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
          onClose={() => setPicking(null)}
          onPick={(id) => {
            const found = customers?.find((c) => c.id === id);
            if (found) setCustomer({ id, name: found.name });
            setPicking(null);
          }}
          header={
            <>
              <Field label="Cari nama atau telepon" onChangeText={setSearch} value={search} />
              {can(CUSTOMER_CREATE) && !!search.trim() && (
                <Button title={`Tambah "${search.trim()}"`} variant="outline" onPress={create} />
              )}
              {!!error && <Text style={common.error}>{error}</Text>}
            </>
          }
        />
      )}
    </Card>
  );
}
