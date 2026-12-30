import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '../../../components/Card';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { Icon, type IconName } from '../../../components/Icon';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { PickerModal } from '../../../components/PickerModal';
import { SearchInput } from '../../../components/SearchInput';
import { useAuth } from '../../../helpers/auth';
import { lostAnswer } from '../../../services/api';
import { colors, font, radius } from '../../../styles/theme';
import { CUSTOMER_CREATE, CUSTOMER_READ, TABLE_READ } from '../../transaction/services/rbac';
import { useCart } from '../stores/cart-context';

type Table = { id: string; name: string; code?: string | null };
type Customer = { id: string; name: string; phone?: string | null };

function PickerRow({
  icon,
  label,
  value,
  placeholder,
  onPress,
  onClear,
  bordered,
}: {
  icon: IconName;
  label: string;
  value?: string;
  placeholder: string;
  onPress: () => void;
  onClear?: () => void;
  bordered?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        bordered && styles.rowBorder,
        pressed && styles.rowPressed,
      ]}
    >
      <View style={[styles.iconBox, value && styles.iconBoxActive]}>
        <Icon name={icon} size={15} color={value ? colors.primary : colors.muted} />
      </View>
      <View style={styles.rowBody}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={value ? styles.rowValue : styles.rowPlaceholder} numberOfLines={1}>
          {value ?? placeholder}
        </Text>
      </View>
      {value && onClear ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Hapus ${label}`}
          hitSlop={10}
          onPress={(e) => {
            e.stopPropagation();
            onClear();
          }}
          style={styles.clearBtn}
        >
          <Icon name="times" size={12} color={colors.muted} />
        </Pressable>
      ) : (
        <Icon name="chevronRight" size={13} color={colors.faint} />
      )}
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

  const hasTables = tables.length > 0;
  const hasCustomer = can(CUSTOMER_READ);
  if (!hasTables && !tablesError && !hasCustomer) return null;

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Detail Pesanan (Opsional)</Text>
      <Card style={styles.card}>
        {hasTables && (
          <PickerRow
            icon="shop"
            label="Meja"
            value={table?.name}
            placeholder="Pilih meja"
            onPress={() => setPicking('table')}
            onClear={() => setTable(null)}
          />
        )}
        {hasCustomer && (
          <PickerRow
            icon="user"
            label="Pelanggan"
            value={customer?.name}
            placeholder="Pilih atau tambah pelanggan"
            onPress={() => setPicking('customer')}
            onClear={() => setCustomer(null)}
            bordered={hasTables}
          />
        )}
        {!!tablesError && (
          <View style={styles.errorWrap}>
            <ErrorRetry message={`Gagal memuat meja. ${tablesError}`} onRetry={loadTables} />
          </View>
        )}
      </Card>

      {picking === 'table' && (
        <PickerModal
          title="Pilih Meja"
          selected={table?.id}
          emptyTitle="Belum ada meja aktif"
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
          title="Pilih Pelanggan"
          avatar
          selected={customer?.id}
          emptyTitle={search.trim() ? 'Pelanggan tidak ditemukan' : 'Belum ada pelanggan'}
          emptyDescription={
            search.trim() && can(CUSTOMER_CREATE)
              ? 'Tap tombol tambah di atas untuk langsung membuat pelanggan baru.'
              : 'Cari berdasarkan nama atau nomor telepon.'
          }
          items={customers?.map((c) => ({ id: c.id, label: c.name, hint: c.phone || 'Tanpa nomor HP' })) ?? null}
          error={searchError ? { message: searchError, onRetry: () => setAttempt((n) => n + 1) } : undefined}
          onClose={() => {
            setPicking(null);
            setSearch('');
            setCreateError('');
          }}
          onPick={(id) => {
            const found = customers?.find((c) => c.id === id);
            if (found) setCustomer({ id, name: found.name });
            setPicking(null);
            setSearch('');
          }}
          header={
            <>
              <SearchInput
                label="Cari nama atau telepon pelanggan"
                placeholder="Cari nama atau nomor HP..."
                placeholderTextColor={colors.faint}
                onChangeText={(text) => {
                  setSearch(text);
                  setCreateError('');
                }}
                value={search}
              />
              {can(CUSTOMER_CREATE) && !!search.trim() && (
                <Pressable
                  accessibilityRole="button"
                  disabled={creating}
                  onPress={create}
                  style={({ pressed }) => [
                    styles.quickAdd,
                    pressed && { opacity: 0.8 },
                    creating && { opacity: 0.5 },
                  ]}
                >
                  <View style={styles.quickAddIcon}>
                    <Icon name="plus" size={12} color={colors.white} />
                  </View>
                  <View style={styles.quickAddBody}>
                    <Text style={styles.quickAddLabel}>Tambah pelanggan baru</Text>
                    <Text style={styles.quickAddName} numberOfLines={1}>{search.trim()}</Text>
                  </View>
                  <Icon name="chevronRight" size={12} color={colors.primary} />
                </Pressable>
              )}
              {!!createError && <ErrorText>{createError}</ErrorText>}
              <LoadingOverlay visible={creating} label="Menyimpan..." />
            </>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  sectionTitle: {
    fontSize: font.caption,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    paddingHorizontal: 2,
  },
  card: { paddingVertical: 0, paddingHorizontal: 0, gap: 0, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.divider },
  rowPressed: { backgroundColor: colors.imageBg },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    backgroundColor: colors.imageBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxActive: { backgroundColor: colors.primary50 },
  rowBody: { flex: 1, gap: 1 },
  rowLabel: { fontSize: font.caption, color: colors.muted },
  rowValue: { fontSize: font.body, fontWeight: '600', color: colors.text },
  rowPlaceholder: { fontSize: font.body, color: colors.faint },
  clearBtn: {
    width: 26,
    height: 26,
    borderRadius: radius.full,
    backgroundColor: colors.imageBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorWrap: { padding: 12 },

  quickAdd: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: radius.xl,
    backgroundColor: colors.primary50,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  quickAddIcon: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAddBody: { flex: 1, gap: 1 },
  quickAddLabel: { fontSize: font.caption, fontWeight: '600', color: colors.primary },
  quickAddName: { fontSize: font.body, fontWeight: '700', color: colors.text },
});
