import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { showConfirm } from '../../../components/ConfirmDialog';
import { DateRangeField } from '../../../components/DateRangeField';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { PageTitle } from '../../../components/PageTitle';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import { sameDay, ymd, type Range } from '../../../helpers/calendar';
import { rupiah, time } from '../../../helpers/format';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { usePaginatedList } from '../../../helpers/usePaginatedList';
import { common } from '../../../styles/common';
import { colors, font, tags } from '../../../styles/theme';
import { AdjustBalanceSheet } from '../components/AdjustBalanceSheet';
import { BalanceHero } from '../components/BalanceHero';
import { MovementSheet } from '../components/MovementSheet';
import { canReverse, categoryLabel, walletType } from '../helpers/categories';
import { getBalances, type Wallet } from '../services/api';
import { CREATE, MANAGE, READ } from '../services/rbac';

type Entry = {
  id: string;
  direction: 'in' | 'out';
  category: string;
  category_name: string | null;
  amount: number;
  note: string | null;
  occurred_at: string;
  created_by_name: string | null;
  transfer_id: string | null;
  reverses_entry_id: string | null;
  is_reversed: boolean;
};

const PAGE_SIZE = 20;
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

const dayLabel = (iso: string) => {
  const day = new Date(iso);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (sameDay(day, new Date())) return 'Hari ini';
  if (sameDay(day, yesterday)) return 'Kemarin';
  return day.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
};

/** One wallet: its balance and the ledger, newest first. */
export default function WalletDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { outlet, request } = useAuth();
  const insets = useSafeAreaInsets();
  const [wallets, setWallets] = useState<Wallet[] | null>(null);
  const [walletError, setWalletError] = useState('');
  const [range, setRange] = useState<Range>({ from: null, to: null });
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [reversing, setReversing] = useState(false);
  const [sheet, setSheet] = useState<'movement' | 'adjust' | null>(null);
  const can = (code: string) => !!outlet?.permissions.includes(code);
  const allowed = can(READ);
  const wallet = wallets?.find((w) => w.id === id);

  const list = usePaginatedList<Entry>(async (page) => {
    const to = range.to ?? range.from;
    const dates = range.from && to ? `&date_from=${ymd(range.from)}&date_to=${ymd(to)}` : '';
    const { data, meta } = await request<{ data: Entry[]; meta: { totalPages: number } }>(
      `/wallets/${id}/entries?page=${page}&limit=${PAGE_SIZE}${dates}`,
    );
    return { rows: data, more: page < meta.totalPages };
  });

  const loadWallet = () => {
    if (!outlet) return;
    setWalletError('');
    // Inactive ones too: their history stays readable.
    getBalances(request, outlet.id, true).then(setWallets).catch((e) => setWalletError(message(e)));
  };

  const reload = () => {
    loadWallet();
    list.load(1);
  };

  useFocusEffect(
    useCallback(() => {
      if (allowed) reload();
    }, [id, outlet?.id, range.from?.getTime(), range.to?.getTime()]),
  );

  if (!allowed) return <Redirect href="/" />;

  const saved = (text: string) => {
    setSheet(null);
    setNotice(text);
    reload();
  };

  const reverse = async (entry: Entry) => {
    setReversing(true);
    setError('');
    setNotice('');
    try {
      await request(`/wallet-entries/${entry.id}/reverse`, { method: 'POST', body: {} });
      setNotice('Catatan dikoreksi.');
    } catch (e) {
      setError(message(e));
    }
    setReversing(false);
    // After a refusal or a lost answer too: the list shows what really happened.
    reload();
  };

  const confirmReverse = (entry: Entry) =>
    showConfirm({
      title: 'Koreksi Catatan',
      message: `Batalkan ${entry.category_name || categoryLabel(entry.category)} ${rupiah(entry.amount)}?${
        entry.transfer_id ? ' Kedua sisi pindah dana ikut dibatalkan.' : ''
      } Catatan lama tetap terlihat di riwayat.`,
      confirmText: 'Koreksi',
      tone: 'warn',
      onConfirm: () => reverse(entry),
    });

  const { rows } = list;
  return (
    <View style={common.fill}>
      <FlatList
        data={rows ?? []}
        keyExtractor={(entry) => entry.id}
        contentContainerStyle={[common.page, { paddingBottom: Math.max(insets.bottom, 16) }]}
        refreshing={false}
        onRefresh={reload}
        onEndReached={list.loadMore}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            <PageTitle title={wallet?.name ?? 'Wallet'} badge={wallet && !wallet.is_active ? 'Nonaktif' : undefined} />
            {!!walletError && <ErrorRetry message={`Saldo gagal dimuat. ${walletError}`} onRetry={loadWallet} />}
            {wallet && (
              <BalanceHero
                label={`${walletType(wallet.type).label} · ${wallet.outlet_name || 'Semua outlet'}`}
                balance={wallet.balance}
                actions={
                  can(CREATE) && wallet.is_active
                    ? [
                        { title: 'Catat', onPress: () => setSheet('movement') },
                        { title: 'Sesuaikan', onPress: () => setSheet('adjust') },
                      ]
                    : undefined
                }
              />
            )}
            {!!notice && <Text accessibilityLiveRegion="polite" style={common.message}>{notice}</Text>}
            {!!error && <ErrorText assertive>{error}</ErrorText>}
            <DateRangeField title="Periode" value={range} onChange={setRange} />
            {!!list.error && <ErrorRetry message={`Riwayat gagal dimuat. ${list.error}`} onRetry={() => list.load(1)} />}
            {list.fetching === 1 && !!rows?.length && <Loading />}
          </View>
        }
        ListFooterComponent={list.fetching > 1 ? <Loading /> : undefined}
        ListEmptyComponent={
          list.error ? undefined : rows && !list.fetching ? (
            <EmptyState
              icon="history"
              title="Belum ada catatan"
              description="Penjualan, pengeluaran, dan pindah dana akan muncul di sini."
              // Not at this outlet, e.g. after switching outlets.
              action={wallets && !wallet ? { title: 'Kembali ke daftar', onPress: () => router.replace('/wallets') } : undefined}
            />
          ) : (
            <Loading />
          )
        }
        renderItem={({ item, index }) => {
          const before = rows?.[index - 1];
          const newDay = !before || !sameDay(new Date(before.occurred_at), new Date(item.occurred_at));
          const isIn = item.direction === 'in';
          return (
            <View style={{ gap: 8 }}>
              {newDay && <Text accessibilityRole="header" style={styles.day}>{dayLabel(item.occurred_at)}</Text>}
              <Card style={styles.card}>
                <View style={styles.info}>
                  <View style={styles.titleRow}>
                    <Text style={common.productName}>{item.category_name || categoryLabel(item.category)}</Text>
                    {item.reverses_entry_id ? (
                      <Tag label="Koreksi" severity="info" />
                    ) : item.is_reversed ? (
                      <Tag label="Dikoreksi" severity="secondary" />
                    ) : null}
                  </View>
                  <Text style={common.muted}>{time(item.occurred_at)} · {item.created_by_name || 'Sistem'}</Text>
                  {!!item.note && <Text style={common.muted}>{item.note}</Text>}
                </View>
                <View style={styles.end}>
                  <Text style={[common.productName, { color: isIn ? tags.success.fg : colors.danger }, item.is_reversed && styles.reversed]}>
                    {isIn ? '+' : '−'}{rupiah(item.amount)}
                  </Text>
                  {can(MANAGE) && !!wallet?.is_active && canReverse(item) && (
                    <Button small variant="text" title="Koreksi" style={styles.reverseBtn} onPress={() => confirmReverse(item)} />
                  )}
                </View>
              </Card>
            </View>
          );
        }}
      />
      <LoadingOverlay visible={reversing} label="Menyimpan..." />
      {sheet === 'movement' && wallets && (
        <MovementSheet wallets={wallets.filter((w) => w.is_active)} walletId={id} onClose={() => setSheet(null)} onSaved={saved} />
      )}
      {sheet === 'adjust' && wallet && <AdjustBalanceSheet wallet={wallet} onClose={() => setSheet(null)} onSaved={saved} />}
    </View>
  );
}

const styles = StyleSheet.create({
  day: { fontSize: font.caption, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.6 },
  card: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 13, paddingHorizontal: 14 },
  info: { flex: 1, gap: 3 },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  end: { alignItems: 'flex-end', gap: 2 },
  reversed: { textDecorationLine: 'line-through', opacity: 0.6 },
  reverseBtn: { alignSelf: 'flex-end', paddingHorizontal: 0 },
});
