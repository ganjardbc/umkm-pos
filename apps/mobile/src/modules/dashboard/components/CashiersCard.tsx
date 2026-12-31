import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '../../../components/Card';
import { useAuth } from '../../../helpers/auth';
import { rupiah, time } from '../../../helpers/format';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { common } from '../../../styles/common';
import { colors, font, radius } from '../../../styles/theme';
import { READ as REPORT_READ } from '../../reports/services/rbac';
import { DASHBOARD_READ } from '../services/rbac';

type Cashier = {
  cashier_id: string;
  name: string;
  total_transactions: number;
  total_sales: number;
  last_transaction_at: string;
};

/** "Kasir aktif hari ini" on the home screen; hidden when it cannot be loaded. */
export function CashiersCard() {
  const { outlet, request } = useAuth();
  const [data, setData] = useState<{ outletId: string; cashiers: Cashier[] } | null>(null);
  const allowed = !!outlet?.permissions.some((p) => p === DASHBOARD_READ || p === REPORT_READ);

  useFocusEffect(
    useCallback(() => {
      if (!allowed || !outlet) return;
      request<Cashier[]>(`/reports/cashiers-today?outlet_id=${outlet.id}`)
        .then((cashiers) => setData({ outletId: outlet.id, cashiers }))
        .catch(() => setData(null));
    }, [outlet?.id, allowed]),
  );

  if (!allowed || !data || data.outletId !== outlet?.id) return null;

  const { cashiers } = data;
  const sales = cashiers.reduce((sum, c) => sum + c.total_transactions, 0);

  return (
    <Card>
      <View style={common.between}>
        <Text accessibilityRole="header" style={common.productName}>Kasir aktif hari ini</Text>
        <Text style={common.muted}>{cashiers.length} kasir · {sales} transaksi</Text>
      </View>
      {!cashiers.length && <Text style={common.muted}>Belum ada transaksi hari ini.</Text>}
      {cashiers.map((c) => (
        <View key={c.cashier_id} style={styles.row}>
          <View style={styles.avatar}>
            <Text style={styles.initial}>{c.name.trim().charAt(0).toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={common.productName} numberOfLines={1}>{c.name}</Text>
            <Text style={common.muted}>{c.total_transactions} transaksi · {time(c.last_transaction_at)}</Text>
          </View>
          <Text style={styles.sales}>{rupiah(c.total_sales)}</Text>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    backgroundColor: colors.primary50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: { fontWeight: '700', color: colors.primary },
  sales: { fontSize: font.label, fontWeight: '700', color: colors.text },
});
