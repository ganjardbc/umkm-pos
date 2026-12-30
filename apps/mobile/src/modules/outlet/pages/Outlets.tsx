import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '../../../components/Avatar';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { Icon } from '../../../components/Icon';
import { Loading } from '../../../components/Loading';
import { Screen } from '../../../components/Screen';
import { SearchInput } from '../../../components/SearchInput';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { common } from '../../../styles/common';
import { colors, radius } from '../../../styles/theme';
import { QrSheet } from '../components/QrSheet';
import { CREATE } from '../services/rbac';

type Row = {
  id: string;
  name: string;
  location?: string | null;
  logo?: string | null;
  guest_session_secret?: string | null;
  is_active: boolean;
};

export default function Outlets() {
  const { outlet, request } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [qrOutlet, setQrOutlet] = useState<Row | null>(null);

  const load = () => {
    setError('');
    // shortcut: one page of 100 (the API maximum); paginate when a merchant has more outlets.
    request<{ data: Row[] }>('/outlets?limit=100')
      .then((res) => setRows(res.data))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  };

  useFocusEffect(useCallback(load, []));

  const query = search.trim().toLowerCase();
  const filtered = (rows ?? []).filter(
    (r) => !query || r.name.toLowerCase().includes(query) || (r.location ?? '').toLowerCase().includes(query),
  );

  return (
    <View style={common.fill}>
      <Screen
        title="Outlet"
        footer={
          outlet?.permissions.includes(CREATE) ? (
            <Button title="Tambah Outlet" onPress={() => router.push('/outlet/new')} />
          ) : undefined
        }
      >
        <SearchInput label="Cari outlet" placeholder="Cari nama atau lokasi..." value={search} onChangeText={setSearch} />
        {!!error && <ErrorRetry message={`Gagal memuat outlet. ${error}`} onRetry={load} />}
        {!rows && !error && <Loading />}
        {rows && filtered.length === 0 && (
          <EmptyState
            icon="shop"
            title={query ? 'Outlet tidak ditemukan' : 'Belum ada outlet'}
            description={query ? 'Coba kata kunci lain.' : 'Tambahkan outlet pertama untuk mulai mengelola cabang.'}
          />
        )}
        {filtered.map((row) => {
          const isCurrent = row.id === outlet?.id;
          return (
            <Card
              key={row.id}
              onPress={() => router.push(`/outlet/${row.id}`)}
              style={[styles.card, isCurrent && styles.currentCard]}
            >
              <View style={styles.row}>
                <Avatar uri={row.logo} name={row.name} size={48} />
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={styles.titleRow}>
                    <Text numberOfLines={1} style={[common.productName, { flexShrink: 1 }]}>
                      {row.name}
                    </Text>
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: row.is_active ? colors.success : colors.danger },
                      ]}
                    />
                  </View>
                  <Text numberOfLines={1} style={common.muted}>
                    {row.location || 'Lokasi belum diatur'}
                  </Text>
                  {(isCurrent || !row.is_active) && (
                    <View style={styles.badges}>
                      {isCurrent && <Tag label="Sedang Dipakai" severity="info" />}
                      {!row.is_active && <Tag label="Tidak Aktif" severity="danger" />}
                    </View>
                  )}
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`QR Katalog ${row.name}`}
                  hitSlop={8}
                  onPress={(e) => {
                    e.stopPropagation();
                    setQrOutlet(row);
                  }}
                  style={({ pressed }) => [styles.qrBtn, pressed && { opacity: 0.7 }]}
                >
                  <Icon name="qrcode" size={16} color={colors.primary600} />
                </Pressable>
                <Icon name="chevronRight" size={12} color={colors.faint} />
              </View>
            </Card>
          );
        })}
      </Screen>
      {qrOutlet && (
        <QrSheet
          outletId={qrOutlet.id}
          outletName={qrOutlet.name}
          guestSessionSecret={qrOutlet.guest_session_secret}
          onClose={() => setQrOutlet(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 14, paddingHorizontal: 14, borderWidth: 1, borderColor: 'transparent' },
  currentCard: { borderColor: colors.primary50, backgroundColor: colors.primary25 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 7, height: 7, borderRadius: radius.full },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  qrBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.primary50,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
