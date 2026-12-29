import { useEffect, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { PageTitle } from '../../../components/PageTitle';
import { SearchInput } from '../../../components/SearchInput';
import { useAuth } from '../../../helpers/auth';
import { lostAnswer } from '../../../services/api';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';
import { opnameCounts, type CountRow } from '../helpers/opname';

type Row = CountRow & { name: string };
type Page = { data: { product_id: string; stock_qty: number; products?: { name: string } | null }[]; meta?: { totalPages: number } };

// The API's limit per request.
const MAX_ITEMS = 500;

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function Opname() {
  const { outlet, request } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [search, setSearch] = useState('');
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

  const { counts, differing } = opnameCounts(rows ?? []);
  const shown = (rows ?? []).filter((row) => row.name.toLowerCase().includes(search.trim().toLowerCase()));

  const submit = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const saved = await request<{ counted: number; adjusted: number }>('/stock/opname', { method: 'POST', body: { outlet_id: outlet?.id, counts } });
      setNotice(`${saved.counted} produk dihitung, ${saved.adjusted} disesuaikan.`);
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
            <SearchInput label="Cari produk" onChangeText={setSearch} placeholder="Cari produk..." value={search} />
            {!!notice && <Text accessibilityLiveRegion="polite" style={common.message}>{notice}</Text>}
            {!!loadError && <ErrorRetry message={`Stok gagal dimuat. ${loadError}`} onRetry={() => load()} />}
          </View>
        }
        ListEmptyComponent={loadError ? undefined : rows ? <EmptyState icon="box" title="Produk tidak ditemukan" /> : <Loading />}
        renderItem={({ item }) => (
          <Card style={styles.row}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={common.productName}>{item.name}</Text>
              <Text style={common.muted}>Sistem: {item.system}</Text>
            </View>
            <TextInput
              accessibilityLabel={`Hitungan ${item.name}`}
              keyboardType="number-pad"
              maxLength={6}
              placeholder="-"
              placeholderTextColor={colors.faint}
              value={item.counted}
              onChangeText={(text) => setRows((all) => all?.map((r) => (r.product_id === item.product_id ? { ...r, counted: text.replace(/\D/g, '') } : r)) ?? null)}
              style={[common.input, styles.input]}
            />
          </Card>
        )}
      />
      <View style={styles.footer}>
        {counts.length > MAX_ITEMS && <ErrorText>Maksimal {MAX_ITEMS} produk per simpan.</ErrorText>}
        {!!error && <ErrorText assertive>{error}</ErrorText>}
        <Button title={`Simpan (${counts.length})`} disabled={busy || !counts.length || counts.length > MAX_ITEMS} onPress={confirm} />
      </View>
      <LoadingOverlay visible={busy} label="Menyimpan..." />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  input: { width: 96, textAlign: 'right' },
  footer: { padding: 16, paddingBottom: 32, gap: 8, backgroundColor: colors.white, borderTopWidth: 1, borderColor: colors.divider },
});
