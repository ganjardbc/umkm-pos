import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { FilterChips } from '../../../components/FilterChips';
import { Icon } from '../../../components/Icon';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { PageTitle } from '../../../components/PageTitle';
import { useAuth } from '../../../helpers/auth';
import { dateTime } from '../../../helpers/format';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { usePaginatedList } from '../../../helpers/usePaginatedList';
import { common } from '../../../styles/common';
import { colors, font, radius } from '../../../styles/theme';
import { getNotifications, markAllRead, markRead, type Notification } from '../services/api';
import { UPDATE } from '../services/rbac';
import { useNotifications } from '../stores/notification-context';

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
          error ? undefined : rows && !fetching ? (
            <EmptyState
              icon="bell"
              title={filter === 'unread' ? 'Semua sudah dibaca' : 'Belum ada notifikasi'}
              description={
                filter === 'unread'
                  ? 'Tidak ada notifikasi baru yang perlu dicek.'
                  : 'Pesanan masuk dari katalog pelanggan akan muncul di sini.'
              }
            />
          ) : (
            <Loading />
          )
        }
        renderItem={({ item }) => {
          const isOrder = item.ref_type === 'transaction' && !!item.ref_id;
          const isUnread = !item.is_read;
          return (
            <Card onPress={() => open(item)} style={[styles.card, isUnread && styles.unreadCard]}>
              <View style={styles.row}>
                <View style={[styles.iconBox, isUnread ? styles.iconUnread : styles.iconRead]}>
                  <Icon
                    name={isOrder ? 'cart' : 'bell'}
                    size={17}
                    color={isUnread ? colors.primary600 : colors.muted}
                  />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={styles.titleRow}>
                    <Text
                      numberOfLines={1}
                      style={[isUnread ? common.productName : styles.readTitle, { flex: 1 }]}
                    >
                      {item.title}
                    </Text>
                    {isUnread && <View style={styles.unreadDot} />}
                  </View>
                  <Text style={isUnread ? common.message : common.muted} numberOfLines={3}>
                    {item.message}
                  </Text>
                  <Text style={styles.time}>{dateTime(item.created_at)}</Text>
                </View>
                {isOrder && <Icon name="chevronRight" size={12} color={colors.faint} />}
              </View>
            </Card>
          );
        }}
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
  card: { paddingVertical: 13, paddingHorizontal: 14, borderWidth: 1, borderColor: 'transparent' },
  unreadCard: { borderColor: colors.primary50, backgroundColor: colors.primary25 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  iconUnread: { backgroundColor: colors.primary50 },
  iconRead: { backgroundColor: colors.imageBg },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  readTitle: { fontSize: font.body, fontWeight: '500', color: colors.text },
  unreadDot: { width: 8, height: 8, borderRadius: radius.full, backgroundColor: colors.primary },
  time: { fontSize: 11, color: colors.faint, marginTop: 2 },
  footer: {
    padding: 16,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderColor: colors.divider,
  },
});
