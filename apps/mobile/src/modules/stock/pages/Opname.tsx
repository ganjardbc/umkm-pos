import { useEffect, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { FilterChips } from '../../../components/FilterChips';
import { Icon } from '../../../components/Icon';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { PageTitle } from '../../../components/PageTitle';
import { SearchInput } from '../../../components/SearchInput';
import { useAuth } from '../../../helpers/auth';
import { lostAnswer } from '../../../services/api';
import { common } from '../../../styles/common';
import { colors, font, radius, tags } from '../../../styles/theme';
import { opnameCounts, type CountRow } from '../helpers/opname';

type Row = CountRow & { name: string };
type Filter = 'all' | 'uncounted' | 'diff';
type Page = { data: { product_id: string; stock_qty: number; products?: { name: string } | null }[]; meta?: { totalPages: number } };

// The API's limit per request.
const MAX_ITEMS = 500;

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function Opname() {
  const { outlet, request } = useAuth();
  const insets = useSafeAreaInsets();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = async (keepTyped = false) => {
    // Numbers already typed survive a reload of the system stock.
    const typed = new Map(keepTyped ? rows?.map((r) => [r.product_id, r.counted]) : []);
    if (!keepTyped) setRows(null);
    setLoadError('');
    try {
      const all: Row[] = [];
      // The inventory endpoint caps a page at 100, so walk every page.
      for (let page = 1; ; page++) {
        const { data, meta } = await request<Page>(`/stock/inventory?outlet_id=${outlet?.id}&page=${page}&limit=100`);
        all.push(...data.map((item) => ({ product_id: item.product_id, name: item.products?.name ?? '-', system: item.stock_qty, counted: typed.get(item.product_id) ?? '' })));
        if (!meta || page >= meta.totalPages) break;
      }
      setRows(all.sort((a, b) => a.name.localeCompare(b.name)));
    } catch (e) {
      setLoadError(message(e));
    }
  };

  useEffect(() => {
    load();
  }, [outlet?.id]);

  const total = rows?.length ?? 0;
  const { counts, differing } = opnameCounts(rows ?? []);
  const uncounted = Math.max(0, total - counts.length);
  const progress = total > 0 ? Math.round((counts.length / total) * 100) : 0;

  const query = search.trim().toLowerCase();
  const shown = (rows ?? []).filter((row) => {
    if (query && !row.name.toLowerCase().includes(query)) return false;
    const filled = row.counted.trim() !== '';
    if (filter === 'uncounted') return !filled;
    if (filter === 'diff') return filled && Number(row.counted) !== row.system;
    return true;
  });

  const submit = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const saved = await request<{ counted: number; adjusted: number }>('/stock/opname', { method: 'POST', body: { outlet_id: outlet?.id, counts } });
      setNotice(`${saved.counted} produk dihitung, ${saved.adjusted} disesuaikan.`);
      setFilter('all');
      await load();
    } catch (e) {
      // A sale may have happened since: show the current stock before the user sends again.
      if (lostAnswer(e)) {
        await load(true);
        setError('Jawaban server tidak diterima. Cek angka stok sistem di atas sebelum menyimpan lagi.');
      } else setError(message(e));
    }
    setBusy(false);
  };

  const confirm = () =>
    Alert.alert('Simpan Stok Opname', `${counts.length} produk dihitung, ${differing} berbeda dengan stok sistem dan akan disesuaikan.`, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Simpan', onPress: submit },
    ]);

  return (
    <View style={common.fill}>
      <FlatList
        data={shown}
        keyExtractor={(row) => row.product_id}
        keyboardShouldPersistTaps="handled"
        // The focused row scrolls above the keyboard; dragging closes it and brings "Simpan" back.
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="on-drag"
        contentContainerStyle={common.page}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <PageTitle title="Stok Opname" />

            {rows && total > 0 && (
              <Card style={styles.progressCard}>
                <View style={common.between}>
                  <View style={{ gap: 2 }}>
                    <Text style={common.muted}>Progres Hitungan</Text>
                    <Text style={styles.progressCount}>
                      {counts.length} <Text style={styles.progressTotal}>/ {total} produk</Text>
                    </Text>
                  </View>
                  <View style={[styles.diffPill, differing > 0 && styles.diffPillWarn]}>
                    <Text style={[styles.diffPillText, differing > 0 && { color: tags.warn.fg }]}>
                      {differing} selisih
                    </Text>
                  </View>
                </View>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${progress}%` }]} />
                </View>
              </Card>
            )}

            <SearchInput label="Cari produk" onChangeText={setSearch} placeholder="Cari produk..." value={search} />

            {rows && total > 0 && (
              <FilterChips
                items={[
                  { value: 'all' as Filter, label: `Semua (${total})` },
                  { value: 'uncounted' as Filter, label: `Belum dihitung (${uncounted})` },
                  { value: 'diff' as Filter, label: `Ada selisih (${differing})` },
                ]}
                selected={filter}
                onSelect={setFilter}
              />
            )}

            {!!notice && (
              <View style={styles.noticeBox}>
                <Text accessibilityLiveRegion="polite" style={styles.noticeText}>{notice}</Text>
              </View>
            )}
            {!!loadError && <ErrorRetry message={`Stok gagal dimuat. ${loadError}`} onRetry={() => load()} />}
          </View>
        }
        ListEmptyComponent={
          loadError ? undefined : rows ? (
            <EmptyState
              icon="warehouse"
              title={
                filter === 'uncounted'
                  ? 'Semua produk sudah dihitung'
                  : filter === 'diff'
                    ? 'Tidak ada selisih stok'
                    : 'Produk tidak ditemukan'
              }
            />
          ) : (
            <Loading />
          )
        }
        renderItem={({ item }) => {
          const filled = item.counted.trim() !== '';
          const current = filled ? Number(item.counted) : item.system;
          const diff = filled ? Number(item.counted) - item.system : null;
          const diffTone = diff === null ? null : diff === 0 ? tags.success : diff > 0 ? tags.info : tags.danger;
          const diffLabel = diff === null ? '' : diff === 0 ? 'Sesuai' : diff > 0 ? `+${diff}` : String(diff);
          const setCounted = (val: string) =>
            setRows((all) => all?.map((r) => (r.product_id === item.product_id ? { ...r, counted: val } : r)) ?? null);
          const stepBy = (delta: number) => setCounted(String(Math.max(0, current + delta)));
          const atZero = current <= 0;
          return (
            <Card style={[styles.row, filled && styles.rowFilled]}>
              <View style={{ flex: 1, gap: 6 }}>
                <Text numberOfLines={1} style={common.productName}>{item.name}</Text>
                <View style={styles.subRow}>
                  <Text style={common.muted}>Sistem: {item.system}</Text>
                  {diffTone ? (
                    <>
                      <View style={[styles.diffBadge, { backgroundColor: diffTone.bg }]}>
                        <Text style={[styles.diffBadgeText, { color: diffTone.fg }]}>{diffLabel}</Text>
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Reset hitungan ${item.name}`}
                        hitSlop={8}
                        onPress={() => setCounted('')}
                      >
                        <Text style={styles.resetText}>Reset</Text>
                      </Pressable>
                    </>
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Tandai ${item.name} sesuai stok sistem`}
                      hitSlop={6}
                      onPress={() => setCounted(String(item.system))}
                      style={({ pressed }) => [styles.matchPill, pressed && { opacity: 0.7 }]}
                    >
                      <Icon name="check" size={10} color={colors.success} />
                      <Text style={styles.matchText}>Sesuai</Text>
                    </Pressable>
                  )}
                </View>
              </View>
              <View style={[common.line, { gap: 8 }]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Kurangi hitungan ${item.name}`}
                  accessibilityState={{ disabled: atZero }}
                  disabled={atZero}
                  onPress={() => stepBy(-1)}
                  hitSlop={7}
                  style={[common.round, styles.step, atZero && common.disabled]}
                >
                  <Text style={[common.roundText, styles.stepText]}>−</Text>
                </Pressable>
                <TextInput
                  accessibilityLabel={`Hitungan ${item.name}`}
                  keyboardType="number-pad"
                  maxLength={6}
                  placeholder="-"
                  placeholderTextColor={colors.faint}
                  value={item.counted}
                  onChangeText={(text) => setCounted(text.replace(/\D/g, ''))}
                  style={styles.input}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Tambah hitungan ${item.name}`}
                  onPress={() => stepBy(1)}
                  hitSlop={7}
                  style={[common.round, styles.step]}
                >
                  <Text style={[common.roundText, styles.stepText]}>+</Text>
                </Pressable>
              </View>
            </Card>
          );
        }}
      />
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        {counts.length > MAX_ITEMS && <ErrorText>Maksimal {MAX_ITEMS} produk per simpan.</ErrorText>}
        {!!error && <ErrorText assertive>{error}</ErrorText>}
        <Button
          title={counts.length ? `Simpan Opname (${counts.length})` : 'Simpan Opname'}
          disabled={busy || !counts.length || counts.length > MAX_ITEMS}
          onPress={confirm}
        />
      </View>
      <LoadingOverlay visible={busy} label="Menyimpan..." />
    </View>
  );
}

const styles = StyleSheet.create({
  progressCard: { paddingVertical: 14, paddingHorizontal: 14, gap: 10 },
  progressCount: { fontSize: font.lead, fontWeight: '800', color: colors.text },
  progressTotal: { fontSize: font.label, fontWeight: '500', color: colors.muted },
  diffPill: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: radius.full,
    backgroundColor: colors.imageBg,
  },
  diffPillWarn: { backgroundColor: tags.warn.bg },
  diffPillText: { fontSize: font.caption, fontWeight: '700', color: colors.muted },
  track: { height: 7, borderRadius: radius.full, backgroundColor: colors.primary50, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.full, backgroundColor: colors.primary },

  noticeBox: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radius.xl,
    backgroundColor: tags.success.bg,
  },
  noticeText: { fontSize: font.label, fontWeight: '600', color: tags.success.fg },

  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 14, borderWidth: 1, borderColor: 'transparent' },
  rowFilled: { borderColor: colors.primary50, backgroundColor: '#FFFDFB' },
  subRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  diffBadge: { paddingVertical: 2, paddingHorizontal: 8, borderRadius: radius.full },
  diffBadgeText: { fontSize: 11, fontWeight: '700' },
  matchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: radius.full,
    backgroundColor: '#f0fdf4',
  },
  matchText: { fontSize: 11, fontWeight: '700', color: colors.success },
  resetText: { fontSize: 11, fontWeight: '600', color: colors.faint },
  step: { width: 30, height: 30 },
  stepText: { fontSize: font.lead },
  input: { minWidth: 34, paddingVertical: 4, paddingHorizontal: 4, textAlign: 'center', fontSize: font.lead, fontWeight: '700', color: colors.text },
  footer: { padding: 16, gap: 8, backgroundColor: colors.white, borderTopWidth: 1, borderColor: colors.divider },
});
