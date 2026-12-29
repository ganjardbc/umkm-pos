import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePaginatedList } from '../../../helpers/usePaginatedList';
import { Card } from '../../../components/Card';
import { dateTime } from '../../../helpers/format';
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
import { colors } from '../../../styles/theme';
import { getNotifications, markAllRead, markRead, type Notification } from '../services/api';
import { UPDATE } from '../services/rbac';
import { useNotifications } from '../stores/notification-context';
import { useFocusEffect } from '../../../helpers/useFocusEffect';

const PAGE_SIZE = 20;

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function Notifications() {
  const { outlet, request } = useAuth();
  const { unread, refresh } = useNotifications();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [marking, setMarking] = useState(false);
  const [readError, setReadError] = useState('');
  const seen = useRef(unread);
  const canUpdate = !!outlet?.permissions.includes(UPDATE);

  const { rows, setRows, error, fetching, load, loadMore } = usePaginatedList<Notification>(async (page) => {
    const { data } = await getNotifications(request, page, PAGE_SIZE, filter === 'unread');
    return { rows: data, more: data.length === PAGE_SIZE };
  });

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

  const showReadAll = canUpdate && unread > 0;

  return (
    <View style={common.fill}>
      <FlatList
        style={common.fill}
        data={rows ?? []}
        keyExtractor={(r) => r.id}
        contentContainerStyle={[common.page, { paddingBottom: showReadAll ? 16 : Math.max(insets.bottom, 16) }]}
        refreshing={false}
        onRefresh={reload}
        onEndReached={loadMore}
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
          <Card onPress={() => open(item)} style={[styles.item, !item.is_read && common.outletOn]}>
            <View style={common.between}>
              <Text style={[common.productName, { flex: 1 }]}>{item.title}</Text>
              {!item.is_read && <Tag label="Baru" severity="success" />}
            </View>
            <Text style={common.message}>{item.message}</Text>
            <Text style={common.muted}>{dateTime(item.created_at)}</Text>
          </Card>
        )}
      />
      {showReadAll && (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Button variant="outline" title="Tandai semua dibaca" disabled={marking} onPress={readAll} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  item: { paddingVertical: 14, gap: 6, borderWidth: 1.5, borderColor: 'transparent' },
  footer: {
    padding: 16,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderColor: colors.divider,
  },
});
