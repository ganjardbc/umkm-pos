import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';

import { Card } from '../../../components/Card';
import { InfoRow } from '../../../components/InfoRow';
import { useAuth } from '../../../helpers/auth';
import { rupiah, shortDate } from '../../../helpers/format';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';
import { getPayables, type Payables } from '../services/api';
import { READ } from '../services/rbac';

const SHOWN = 3;

/** "Utang jatuh tempo" on the home screen; hidden when there is none, or it cannot be loaded. */
export function DueCard() {
  const { outlet, request } = useAuth();
  const [data, setData] = useState<{ outletId: string; suppliers: Payables['suppliers'] } | null>(null);
  const allowed = !!outlet?.permissions.includes(READ);

  useFocusEffect(
    useCallback(() => {
      if (!allowed || !outlet) return;
      getPayables(request, outlet.id)
        .then(({ suppliers }) => setData({ outletId: outlet.id, suppliers }))
        .catch(() => setData(null));
    }, [outlet?.id, allowed]),
  );

  // Sorted by the nearest due date already.
  const due = allowed && data?.outletId === outlet?.id ? data!.suppliers.filter((s) => s.overdue + s.due_soon > 0) : [];
  if (!due.length) return null;

  return (
    <Card onPress={() => router.push('/purchases?status=open')}>
      <Text accessibilityRole="header" style={common.productName}>Utang jatuh tempo</Text>
      {due.slice(0, SHOWN).map((item) => (
        <View key={item.supplier_id ?? ''}>
          <InfoRow label={item.name || 'Tanpa supplier'} labelStyle={common.message} value={rupiah(item.overdue + item.due_soon)} />
          <Text style={[common.muted, !!item.overdue && { color: colors.danger }]}>
            {item.overdue ? `${rupiah(item.overdue)} lewat sejak` : 'Jatuh tempo'} {item.next_due_on ? shortDate(item.next_due_on) : ''}
          </Text>
        </View>
      ))}
      {due.length > SHOWN && <Text style={common.muted}>Dan {due.length - SHOWN} supplier lain.</Text>}
    </Card>
  );
}
