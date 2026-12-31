import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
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
import { notificationTarget, notificationType, relativeTime, TONES } from '../helpers/types';
import { getNotifications, markAllRead, markRead, type Notification } from '../services/api';
import { UPDATE } from '../services/rbac';
import { useNotifications } from '../stores/notification-context';

const PAGE_SIZE = 20;

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function Notifications() {
  const { session, outlet, request } = useAuth();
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
      // Not awaited: a failed read receipt must not block opening the page.
      markRead(request, item.id).then(refresh).catch(() => {});
    }
    const target = notificationTarget(item);
    // `navigate` switches to the tab instead of stacking a second copy of it.
    if (target) router.navigate(target.path as never);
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
          const type = notificationType(item.type);
          const tone = TONES[type.tone];
          const target = notificationTarget(item);
          const isUnread = !item.is_read;
          const outletName = session?.outlets.find((o) => o.id === item.outlet_id)?.name;
          return (
            <Card style={styles.card}>
              <Pressable
                accessibilityRole={target ? 'button' : undefined}
                disabled={!target}
                onPress={() => open(item)}
                style={styles.row}
              >
                <View style={[styles.iconBox, { backgroundColor: tone.bg }]}>
                  <Icon name={type.icon} size={17} color={tone.fg} />
                </View>
                <View style={{ flex: 1, gap: 6 }}>
                  <View style={styles.titleRow}>
                    <Text style={[isUnread ? common.productName : styles.readTitle, { flex: 1 }]}>{item.title}</Text>
                    {isUnread && <View accessibilityLabel="Belum dibaca" style={styles.unreadDot} />}
                  </View>
                  <View style={styles.meta}>
                    {/* The chip would only repeat a title that already says the type. */}
                    {type.label.toLowerCase() !== item.title.trim().toLowerCase() && (
                      <Text style={[styles.chip, { backgroundColor: tone.bg, color: tone.fg }]}>{type.label}</Text>
                    )}
                    {!!outletName && (
                      <View style={styles.metaItem}>
                        <Icon name="shop" size={10} color={colors.faint} />
                        <Text style={styles.metaText}>{outletName}</Text>
                      </View>
                    )}
                    <View style={styles.metaItem}>
                      <Icon name="clock" size={10} color={colors.faint} />
                      <Text style={styles.metaText}>{relativeTime(item.created_at)}</Text>
                    </View>
                  </View>
                  <Text style={common.message}>{item.message}</Text>
                </View>
              </Pressable>
              {!!target && (
                <View style={[common.between, common.divided]}>
                  <Text style={styles.metaText}>{dateTime(item.created_at)}</Text>
                  <Pressable accessibilityRole="button" hitSlop={10} onPress={() => open(item)} style={styles.metaItem}>
                    <Text style={styles.action}>{target.isDetail ? 'Lihat Detail' : 'Lihat'}</Text>
                    <Icon name="arrowRight" size={11} color={colors.primary} />
                  </Pressable>
                </View>
              )}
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
  card: { paddingVertical: 14, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  iconBox: { width: 40, height: 40, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  readTitle: { fontSize: font.body, fontWeight: '500', color: colors.text },
  unreadDot: { width: 8, height: 8, marginTop: 6, borderRadius: radius.full, backgroundColor: colors.primary },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 4 },
  chip: { fontSize: 11, fontWeight: '600', paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.full, overflow: 'hidden' },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { fontSize: 11, color: colors.faint },
  action: { fontSize: font.label, fontWeight: '600', color: colors.primary },
  footer: {
    padding: 16,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderColor: colors.divider,
  },
});
