import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';

import { Card } from '../../../components/Card';
import { ChoiceMark } from '../../../components/ChoiceMark';
import { DateRangeField } from '../../../components/DateRangeField';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { InfoRow } from '../../../components/InfoRow';
import { Loading } from '../../../components/Loading';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';
import type { Range } from '../../../helpers/calendar';
import { differenceSeverity, matchesHistory, show, type Closed } from '../helpers/summary';

type Row = Closed & {
  id: string;
  status: string;
  start_time: string;
  end_time?: string | null;
  closed_by_system?: boolean;
  shift_owner?: { name?: string } | null;
};

const PAGE_SIZE = 10;
const time = (value?: string | null) => (value ? new Date(value).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-');

// Mirrors the web's /shift?tab=shift-histories and its detail page.
export function ShiftHistory({ header }: { header: ReactNode }) {
  const { outlet, request } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState<Range>({ from: null, to: null });
  const [onlyDifference, setOnlyDifference] = useState(false);
  const [error, setError] = useState('');
  const [fetching, setFetching] = useState(0);
  const paging = useRef({ page: 1, more: false, request: 0 });
  // The list endpoint has no period or difference filter, so those look at the latest 100.
  // shortcut: older shifts are not reached while filtering; add the filters to the API.
  const filtering = !!period.from || onlyDifference;

  const load = async (page: number) => {
    const id = ++paging.current.request;
    paging.current.more = false;
    setError('');
    setFetching(page);
    try {
      const { data } = await request<{ data: Row[] }>(
        `/shifts?outlet_id=${outlet?.id}&page=${page}&limit=${filtering ? 100 : PAGE_SIZE}${search.trim() ? `&search=${encodeURIComponent(search.trim())}` : ''}`,
      );
      if (id !== paging.current.request) return;
      paging.current = { page, more: !filtering && data.length === PAGE_SIZE, request: id };
      const found = filtering ? data.filter((s) => matchesHistory(s, period, onlyDifference)) : data;
      setRows((list) => (page === 1 ? found : [...(list ?? []), ...found]));
    } catch (e) {
      if (id !== paging.current.request) return;
      paging.current.more = page > 1;
      setError(e instanceof Error ? e.message : String(e));
    }
    if (id === paging.current.request) setFetching(0);
  };

  // Not on focus: coming back from the detail keeps the list and its scroll position.
  useEffect(() => {
    paging.current.request++;
    paging.current.more = false;
    setRows(null);
    const timer = setTimeout(() => load(1), 300);
    return () => clearTimeout(timer);
  }, [outlet?.id, search, period, onlyDifference]);

  return (
    <>
      <FlatList
        style={common.fill}
        data={rows ?? []}
        keyExtractor={(r) => r.id}
        contentContainerStyle={common.page}
        keyboardShouldPersistTaps="handled"
        refreshing={false}
        onRefresh={() => load(1)}
        onEndReached={() => paging.current.more && load(paging.current.page + 1)}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            {header}
            <TextInput accessibilityLabel="Cari riwayat" onChangeText={setSearch} placeholder="Cari riwayat..." style={[common.input, { backgroundColor: colors.white }]} value={search} />
            <DateRangeField title="Periode" value={period} onChange={setPeriod} />
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: onlyDifference }}
              onPress={() => setOnlyDifference(!onlyDifference)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}
            >
              <ChoiceMark on={onlyDifference} multiple />
              <Text style={common.message}>Hanya yang ada selisih</Text>
            </Pressable>
            {filtering && <Text style={common.muted}>Filter memeriksa 100 catatan terbaru.</Text>}
            {!!error && <ErrorRetry message={`Riwayat gagal dimuat. ${error}`} onRetry={() => load(1)} />}
            {fetching === 1 && !!rows?.length && <Loading />}
          </View>
        }
        ListFooterComponent={fetching > 1 ? <Loading /> : undefined}
        ListEmptyComponent={error ? undefined : rows && !fetching ? <EmptyState icon="clock" title="Riwayat masih kosong" /> : <Loading />}
        renderItem={({ item }) => {
          const severity = differenceSeverity(item.cash_difference);
          const closed = item.status !== 'open';
          return (
            <Pressable accessibilityRole="button" disabled={!closed} onPress={() => router.push(`/shift/${item.id}`)}>
              <Card>
                <View style={common.between}>
                  <View style={{ flex: 1 }}>
                    <Text style={common.productName}>{new Date(item.start_time).toLocaleDateString('id-ID', { dateStyle: 'medium' })}</Text>
                    <Text style={common.muted}>{time(item.start_time)} - {time(item.end_time)}</Text>
                  </View>
                  <Tag label={closed ? 'Tutup' : 'Buka'} severity={closed ? 'secondary' : 'success'} />
                </View>
                <View style={[common.divided, { gap: 8 }]}>
                  <InfoRow label="Kasir" value={item.shift_owner?.name ?? '-'} />
                  <InfoRow label="Kas Awal" value={show(item.opening_cash)} />
                  <InfoRow label="Kas Akhir" value={show(item.closing_cash)} />
                  <View style={common.between}>
                    <Text style={common.muted}>Selisih</Text>
                    {severity ? <Tag label={show(item.cash_difference)} severity={severity} /> : <Text style={common.muted}>-</Text>}
                  </View>
                  {item.closed_by_system && <Text style={common.muted}>Ditutup otomatis</Text>}
                </View>
              </Card>
            </Pressable>
          );
        }}
      />
    </>
  );
}
