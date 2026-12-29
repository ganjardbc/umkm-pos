import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';

import { Avatar } from '../../../components/Avatar';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { Loading } from '../../../components/Loading';
import { Screen } from '../../../components/Screen';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { common } from '../../../styles/common';
import { CREATE } from '../services/rbac';

type Row = { id: string; name: string; location?: string | null; logo?: string | null; is_active: boolean };

export default function Outlets() {
  const { outlet, request } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    // shortcut: one page of 100 (the API maximum); paginate when a merchant has more outlets.
    request<{ data: Row[] }>('/outlets?limit=100')
      .then((res) => setRows(res.data))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  };

  useFocusEffect(useCallback(load, []));

  return (
    <Screen
      title="Outlet"
      footer={outlet?.permissions.includes(CREATE) ? <Button title="+ Tambah Outlet" onPress={() => router.push('/outlet/new')} /> : undefined}
    >
      {!!error && <ErrorRetry message={`Gagal memuat outlet. ${error}`} onRetry={load} />}
      {!rows && !error && <Loading />}
      {rows?.length === 0 && <EmptyState icon="building" title="Belum ada outlet" />}
      {rows?.map((row) => (
        <Card key={row.id} onPress={() => router.push(`/outlet/${row.id}`)}>
          <View style={common.between}>
            <Avatar uri={row.logo} name={row.name} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text numberOfLines={1} style={common.productName}>{row.name}</Text>
              <Text numberOfLines={1} style={common.muted}>{row.location || '-'}</Text>
            </View>
            <View>
              <Tag label={row.is_active ? 'Aktif' : 'Tidak Aktif'} severity={row.is_active ? 'success' : 'danger'} />
            </View>
          </View>
        </Card>
      ))}
    </Screen>
  );
}
