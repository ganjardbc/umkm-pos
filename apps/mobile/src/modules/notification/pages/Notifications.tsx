import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../../../components/Button';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { FilterChips } from '../../../components/FilterChips';
import { PageTitle } from '../../../components/PageTitle';
import { Tag } from '../../../components/Tag';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';
import { getNotifications, markAllRead, markRead, type Notification } from '../services/api';
import { UPDATE } from '../services/rbac';
import { useNotifications } from '../stores/notification-context';

const PAGE_SIZE = 20;

const dateTime = (value: string) => new Date(value).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' });
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function Notifications() {
  const { outlet, request } = useAuth();
  const { unread, refresh } = useNotifications();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [rows, setRows] = useState<Notification[] | null>(null);
  const [error, setError] = useState('');
  // Page being fetched; 0 when idle.
  const [fetching, setFetching] = useState(0);
  const [marking, setMarking] = useState(false);
  const [readError, setReadError] = useState('');
  const paging = useRef({ page: 1, more: false, request: 0 });
  const seen = useRef(unread);
  const canUpdate = !!outlet?.permissions.includes(UPDATE);

  const load = async (page: number) => {
    const id = ++paging.current.request;
    paging.current.more = false;
    setError('');
    setFetching(page);
    try {
      const { data } = await getNotifications(request, page, PAGE_SIZE, filter === 'unread');
      if (id !== paging.current.request) return;
      paging.current = { page, more: data.length === PAGE_SIZE, request: id };
      setRows((list) => (page === 1 ? data : [...(list ?? []), ...data]));
    } catch (e) {
      if (id !== paging.current.request) return;
      // Keep paging from where it was, so scrolling again retries.
      paging.current.more = page > 1;
      setError(message(e));
    }
    if (id === paging.current.request) setFetching(0);
  };

  const reload = () => {
    load(1);
    refresh();
  };

  useFocusEffect(
    useCallback(() => {
      setRows(null);
      reload();
    }, [outlet?.id, filter]),
  );

  // A new one arrived while the list is open.
  useEffect(() => {
    if (unread > seen.current) load(1);
    seen.current = unread;
  }, [unread]);

  const open = (item: Notification) => {
    if (!item.is_read && canUpdate) {
      setRows((list) => list?.map((row) => (row.id === item.id ? { ...row, is_read: true } : row)) ?? null);
      // Not awaited: a failed read receipt must not block opening the order.
      markRead(request, item.id).then(refresh).catch(() => {});
    }
    if (item.ref_type === 'transaction' && item.ref_id) router.push(`/transaction/${item.ref_id}`);
  };

  const readAll = async () => {
    setMarking(true);
    setReadError('');
    try {
      await markAllRead(request);
      reload();
    } catch (e) {
      setReadError(message(e));
    }
    setMarking(false);
  };

  return (
    <FlatList
      style={common.fill}
      data={rows ?? []}
      keyExtractor={(r) => r.id}
      contentContainerStyle={[common.page, { paddingBottom: Math.max(insets.bottom, 16) }]}
      refreshing={false}
      onRefresh={reload}
      onEndReached={() => paging.current.more && load(paging.current.page + 1)}
      ListHeaderComponent={
        <View style={{ gap: 12 }}>
          <PageTitle title="Notifikasi" />
          <FilterChips
            items={[
              { value: 'all', label: 'Semua' },
              { value: 'unread', label: unread ? `Belum dibaca (${unread})` : 'Belum dibaca' },
            ]}
            selected={filter}
            onSelect={setFilter}
          />
          {canUpdate && unread > 0 && <Button small variant="secondary" title="Tandai semua dibaca" onPress={readAll} />}
          {!!readError && <ErrorRetry message={`Gagal menandai dibaca. ${readError}`} onRetry={readAll} />}
          <LoadingOverlay visible={marking} />
          {!!error && <ErrorRetry message={error} onRetry={reload} />}
          {fetching === 1 && !!rows?.length && <Loading />}
        </View>
      }
      ListFooterComponent={fetching > 1 ? <Loading /> : undefined}
      ListEmptyComponent={
        error ? undefined : (
          rows && !fetching ? <EmptyState icon="bell" title={filter === 'unread' ? 'Semua sudah dibaca' : 'Belum ada notifikasi'} /> : <Loading />
        )
      }
      renderItem={({ item }) => (
        <Pressable accessibilityRole="button" onPress={() => open(item)} style={[common.card, styles.item, !item.is_read && common.outletOn]}>
          <View style={common.between}>
            <Text style={[common.productName, { flex: 1 }]}>{item.title}</Text>
            {!item.is_read && <Tag label="Baru" severity="success" />}
          </View>
          <Text style={common.message}>{item.message}</Text>
          <Text style={common.muted}>{dateTime(item.created_at)}</Text>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  item: { paddingVertical: 14, gap: 6, borderWidth: 1.5, borderColor: 'transparent' },
});
