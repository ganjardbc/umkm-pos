import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../../../components/Button';
import { PageTitle } from '../../../components/PageTitle';
import { Tabs } from '../../../components/Tabs';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';
import { History } from '../components/History';
import { Inventory } from '../components/Inventory';
import { ADJUST } from '../services/rbac';

export default function Stock() {
  const { outlet } = useAuth();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<'inventory' | 'history'>('inventory');
  const canAdjust = !!outlet?.permissions.includes(ADJUST);
  const { low } = useLocalSearchParams<{ low?: string }>();
  const [lowOnly, setLowOnly] = useState(low === '1');

  const header = (
    <View style={{ gap: 12 }}>
      <PageTitle title="Stok" />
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

  return (
    <View style={common.fill}>
      {tab === 'inventory' ? <Inventory header={header} lowOnly={lowOnly} onShowAll={() => setLowOnly(false)} /> : <History header={header} />}
      {canAdjust && (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <Button title="Stok Opname" onPress={() => router.push('/stock/opname')} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    padding: 16,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderColor: colors.divider,
  },
});
