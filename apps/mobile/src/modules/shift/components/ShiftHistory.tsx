import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '../../../components/Card';
import { DateRangeField } from '../../../components/DateRangeField';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { Icon } from '../../../components/Icon';
import { Loading } from '../../../components/Loading';
import { SearchInput } from '../../../components/SearchInput';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import type { Range } from '../../../helpers/calendar';
import { time } from '../../../helpers/format';
import { usePaginatedList } from '../../../helpers/usePaginatedList';
import { common } from '../../../styles/common';
import { colors, font, radius, tags } from '../../../styles/theme';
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

// Mirrors the web's /shift?tab=shift-histories and its detail page.
export function ShiftHistory({ header }: { header: ReactNode }) {
  const { outlet, request } = useAuth();
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState<Range>({ from: null, to: null });
  const [onlyDifference, setOnlyDifference] = useState(false);
  // The list endpoint has no period or difference filter, so those look at the latest 100.
  const filtering = !!period.from || onlyDifference;

  const { rows, error, fetching, load, loadMore, reset } = usePaginatedList<Row>(async (page) => {
    const { data } = await request<{ data: Row[] }>(
      `/shifts?outlet_id=${outlet?.id}&status=closed&page=${page}&limit=${filtering ? 100 : PAGE_SIZE}${search.trim() ? `&search=${encodeURIComponent(search.trim())}` : ''}`,
    );
    const found = filtering ? data.filter((s) => matchesHistory(s, period, onlyDifference)) : data;
    return { rows: found, more: !filtering && data.length === PAGE_SIZE };
  });

  // Not on focus: coming back from the detail keeps the list and its scroll position.
  useEffect(() => {
    reset();
    const timer = setTimeout(() => load(1), 300);
    return () => clearTimeout(timer);
  }, [outlet?.id, search, period, onlyDifference]);

  const clearFilters = () => {
    setPeriod({ from: null, to: null });
    setOnlyDifference(false);
  };

  return (
    <FlatList
      style={common.fill}
      data={rows ?? []}
      keyExtractor={(r) => r.id}
      contentContainerStyle={common.page}
      keyboardShouldPersistTaps="handled"
      refreshing={false}
      onRefresh={() => load(1)}
      onEndReached={loadMore}
      ListHeaderComponent={
        <View style={{ gap: 12 }}>
          {header}
          <SearchInput label="Cari riwayat" onChangeText={setSearch} placeholder="Cari nama kasir..." value={search} />

          {/* Compact 1-Row Filter Bar: Period + Difference Toggle Pill */}
          <View style={styles.filterRow}>
            <View style={styles.periodWrap}>
              <DateRangeField title="Periode" value={period} onChange={setPeriod} />
            </View>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: onlyDifference }}
              onPress={() => setOnlyDifference((v) => !v)}
              style={({ pressed }) => [
                styles.diffToggle,
                onlyDifference && styles.diffToggleActive,
                pressed && { opacity: 0.75 },
              ]}
            >
              {onlyDifference && <Icon name="check" size={11} color={colors.primary600} />}
              <Text style={[styles.diffToggleText, onlyDifference && styles.diffToggleTextActive]}>
                Ada Selisih
              </Text>
            </Pressable>
          </View>

          {filtering && (
            <View style={styles.filterMetaRow}>
              <Text style={styles.filterMetaText}>Memeriksa 100 shift terbaru</Text>
              <Pressable hitSlop={8} onPress={clearFilters}>
                <Text style={styles.resetLink}>Reset filter</Text>
              </Pressable>
            </View>
          )}

          {!!error && <ErrorRetry message={`Riwayat gagal dimuat. ${error}`} onRetry={() => load(1)} />}
          {fetching === 1 && !!rows?.length && <Loading />}
        </View>
      }
      ListFooterComponent={fetching > 1 ? <Loading /> : undefined}
      ListEmptyComponent={
        error ? undefined : rows && !fetching ? (
          <EmptyState
            icon="clock"
            title={filtering || search.trim() ? 'Riwayat tidak ditemukan' : 'Riwayat masih kosong'}
            description={filtering || search.trim() ? 'Coba ubah pencarian atau filter periode.' : 'Riwayat shift yang selesai akan tampil di sini.'}
          />
        ) : (
          <Loading />
        )
      }
      renderItem={({ item }) => {
        const severity = differenceSeverity(item.cash_difference);
        const closed = item.status !== 'open';
        const diffColor = severity === 'danger' ? colors.danger : severity === 'success' ? tags.success.fg : colors.text;
        return (
          <Pressable
            accessibilityRole="button"
            disabled={!closed}
            onPress={() => router.push(`/shift/${item.id}`)}
            style={({ pressed }) => [pressed && closed && { opacity: 0.78 }]}
          >
            <Card style={styles.card}>
              {/* Top: Date + Time + Cashier | Status */}
              <View style={styles.cardTop}>
                <View style={styles.cardIdentity}>
                  <Text style={styles.dateTitle}>
                    {new Date(item.start_time).toLocaleDateString('id-ID', { dateStyle: 'medium' })}
                  </Text>
                  <Text style={styles.subMeta} numberOfLines={1}>
                    {time(item.start_time)} – {item.end_time ? time(item.end_time) : 'Sekarang'} · {item.shift_owner?.name ?? '-'}
                  </Text>
                </View>
                <View style={styles.cardRight}>
                  <Tag label={closed ? 'Tutup' : 'Buka'} severity={closed ? 'secondary' : 'success'} />
                  {closed && <Icon name="chevronRight" size={12} color={colors.faint} />}
                </View>
              </View>

              {/* 3-Column Cash Summary Strip */}
              <View style={styles.summaryStrip}>
                <View style={styles.sumCol}>
                  <Text style={styles.sumLabel}>Kas Awal</Text>
                  <Text adjustsFontSizeToFit numberOfLines={1} style={styles.sumValue}>
                    {show(item.opening_cash)}
                  </Text>
                </View>
                <View style={styles.sumCol}>
                  <Text style={styles.sumLabel}>Kas Akhir</Text>
                  <Text adjustsFontSizeToFit numberOfLines={1} style={styles.sumValue}>
                    {show(item.closing_cash)}
                  </Text>
                </View>
                <View style={[styles.sumCol, styles.sumColRight]}>
                  <Text style={styles.sumLabel}>Selisih</Text>
                  <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.sumValue, { color: diffColor }]}>
                    {severity ? show(item.cash_difference) : '-'}
                  </Text>
                </View>
              </View>

              {item.closed_by_system && (
                <Text style={styles.autoClosed}>Ditutup otomatis oleh sistem</Text>
              )}
            </Card>
          </Pressable>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  filterRow: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  periodWrap: { flex: 1 },
  diffToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: common.input.borderRadius,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  diffToggleActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary50,
  },
  diffToggleText: { fontSize: font.label, fontWeight: '600', color: colors.muted },
  diffToggleTextActive: { color: colors.primary600 },

  filterMetaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  filterMetaText: { fontSize: font.caption, color: colors.muted },
  resetLink: { fontSize: font.caption, fontWeight: '700', color: colors.primary },

  card: { paddingVertical: 14, paddingHorizontal: 14, gap: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  cardIdentity: { flex: 1, gap: 2 },
  dateTitle: { fontSize: font.body, fontWeight: '700', color: colors.text },
  subMeta: { fontSize: font.caption, color: colors.muted },
  cardRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },

  summaryStrip: {
    flexDirection: 'row',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  sumCol: { flex: 1, gap: 2 },
  sumColRight: { alignItems: 'flex-end' },
  sumLabel: { fontSize: 11, color: colors.muted },
  sumValue: { fontSize: font.label, fontWeight: '700', color: colors.text },
  autoClosed: { fontSize: 11, color: colors.muted, fontStyle: 'italic' },
});
