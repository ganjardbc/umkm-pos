import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { FilterChips } from '../../../components/FilterChips';
import { Loading } from '../../../components/Loading';
import { PageTitle } from '../../../components/PageTitle';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import { rupiah, shortDate } from '../../../helpers/format';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { usePaginatedList } from '../../../helpers/usePaginatedList';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';
import { statusTag } from '../helpers/status';
import { getPayables, type Payables, type PurchaseRow } from '../services/api';
import { CREATE, READ } from '../services/rbac';

const PAGE_SIZE = 20;

/** Pembelian: what was bought from suppliers, and what is still owed. */
export default function Purchases() {
  const { outlet, request } = useAuth();
  const insets = useSafeAreaInsets();
  // The home screen reminder opens the unpaid ones.
  const { status } = useLocalSearchParams<{ status?: string }>();
  const [tab, setTab] = useState<'all' | 'open'>(status === 'open' ? 'open' : 'all');
  const [payables, setPayables] = useState<Payables | null>(null);
  const [payablesError, setPayablesError] = useState('');
  const allowed = !!outlet?.permissions.includes(READ);
  const canCreate = !!outlet?.permissions.includes(CREATE);

  const { rows, error, fetching, load, loadMore, reset } = usePaginatedList<PurchaseRow>(async (page) => {
    const { data, meta } = await request<{ data: PurchaseRow[]; meta: { totalPages: number } }>(
      `/purchases?outlet_id=${outlet?.id}&page=${page}&limit=${PAGE_SIZE}${tab === 'open' ? '&status=open' : ''}`,
    );
    return { rows: data, more: page < meta.totalPages };
  });

  const loadPayables = () => {
    if (!outlet) return;
    setPayablesError('');
    getPayables(request, outlet.id)
      .then(setPayables)
      .catch((e) => setPayablesError(e instanceof Error ? e.message : String(e)));
  };

  useFocusEffect(
    useCallback(() => {
      if (!allowed) return;
      load(1);
      loadPayables();
    }, [outlet?.id, tab]),
  );

  if (!allowed) return <Redirect href="/" />;

  return (
    <View style={common.fill}>
      <FlatList
        data={rows ?? []}
        keyExtractor={(row) => row.id}
        contentContainerStyle={[common.page, { paddingBottom: canCreate ? 16 : Math.max(insets.bottom, 16) }]}
        refreshing={false}
        onRefresh={() => {
          load(1);
          loadPayables();
        }}
        onEndReached={loadMore}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <PageTitle title="Pembelian" />
            <Card>
              <View style={{ gap: 2 }}>
                <Text style={common.muted}>Utang ke supplier</Text>
                <Text style={common.title}>{payables ? rupiah(payables.total_debt) : 'Rp—'}</Text>
                {!!payables?.total_overdue && (
                  <Text style={[common.muted, { color: colors.danger }]}>{rupiah(payables.total_overdue)} lewat jatuh tempo</Text>
                )}
              </View>
              <View style={common.chips}>
                <Button small variant="secondary" icon="truck" title="Supplier" onPress={() => router.push('/purchases/suppliers')} />
                <Button small variant="secondary" icon="chartBar" title="Laporan" onPress={() => router.push('/reports/purchases')} />
              </View>
            </Card>
            {!!payablesError && <ErrorRetry message={`Utang gagal dimuat. ${payablesError}`} onRetry={loadPayables} />}
            <FilterChips
              items={[
                { value: 'all' as const, label: 'Semua' },
                { value: 'open' as const, label: 'Belum Lunas' },
              ]}
              selected={tab}
              onSelect={(next) => {
                reset();
                setTab(next);
              }}
            />
            {!!error && <ErrorRetry message={`Pembelian gagal dimuat. ${error}`} onRetry={() => load(1)} />}
            {fetching === 1 && !!rows?.length && <Loading />}
          </View>
        }
        ListFooterComponent={fetching > 1 ? <Loading /> : undefined}
        ListEmptyComponent={
          error ? undefined : rows && !fetching ? (
            <EmptyState
              icon="shoppingBag"
              title={tab === 'open' ? 'Tidak ada utang' : 'Belum ada pembelian'}
              description={tab === 'open' ? 'Semua pembelian di outlet ini sudah lunas.' : 'Barang yang dibeli dari supplier akan tampil di sini.'}
            />
          ) : (
            <Loading />
          )
        }
        renderItem={({ item }) => (
          <Card onPress={() => router.push(`/purchases/${item.id}`)}>
            <View style={[common.between, { alignItems: 'flex-start' }]}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text numberOfLines={1} style={common.productName}>{item.supplier?.name || 'Tanpa supplier'}</Text>
                <Text numberOfLines={1} style={common.muted}>
                  {shortDate(item.purchased_on)} · {item.item_count} barang{item.invoice_no ? ` · ${item.invoice_no}` : ''}
                </Text>
                {item.debt > 0 && !!item.due_on && (
                  <Text style={[common.muted, item.is_overdue && { color: colors.danger }]}>Jatuh tempo {shortDate(item.due_on)}</Text>
                )}
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text style={[common.productName, item.status === 'cancelled' && { textDecorationLine: 'line-through', color: colors.faint }]}>
                  {rupiah(item.total)}
                </Text>
                {item.status === 'partial' && <Text style={common.muted}>Sisa {rupiah(item.debt)}</Text>}
                <Tag {...statusTag(item)} />
              </View>
            </View>
          </Card>
        )}
      />
      {canCreate && (
        <View style={[common.header, { padding: 16, paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Button title="Catat Pembelian" onPress={() => router.push('/purchases/new')} />
        </View>
      )}
    </View>
  );
}
