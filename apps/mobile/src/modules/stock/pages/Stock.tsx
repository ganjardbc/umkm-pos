import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '../../../components/Button';
import { PageTitle } from '../../../components/PageTitle';
import { Tabs } from '../../../components/Tabs';
import { useAuth } from '../../../helpers/auth';
import { History } from '../components/History';
import { Inventory } from '../components/Inventory';
import { ADJUST } from '../services/rbac';

export default function Stock() {
  const { outlet } = useAuth();
  const [tab, setTab] = useState<'inventory' | 'history'>('inventory');

  const header = (
    <View style={{ gap: 12 }}>
      <PageTitle title="Stok" />
      {outlet?.permissions.includes(ADJUST) && <Button title="Stok Opname" variant="outline" onPress={() => router.push('/stock/opname')} />}
      <Tabs
        items={[
          { value: 'inventory', label: 'Inventori' },
          { value: 'history', label: 'Riwayat' },
        ]}
        selected={tab}
        onSelect={setTab}
      />
    </View>
  );

  return tab === 'inventory' ? <Inventory header={header} /> : <History header={header} />;
}
