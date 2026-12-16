import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { Card } from '../../../components/Card';
import { Tag } from '../../../components/Tag';
import { common } from '../../../styles/common';
import { show, type Money } from '../helpers/summary';

export type CashEntryRow = { id: string; type: 'in' | 'out'; amount: Money; reason: string; created_at?: string; created_by_name?: string | null };

/** "Catatan Kas", as on the web. `action` sits beside the heading. */
export function CashEntries({ entries, action }: { entries: CashEntryRow[]; action?: ReactNode }) {
  return (
    <Card>
      <View style={common.between}>
        <Text style={common.bold}>Catatan Kas</Text>
        {action}
      </View>
      {!entries.length && <Text style={common.muted}>Belum ada catatan kas.</Text>}
      {entries.map((entry) => (
        <View key={entry.id} style={[common.between, common.divided]}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={common.productName}>{entry.reason}</Text>
            <Text style={common.muted}>
              {entry.created_at ? new Date(entry.created_at).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' }) : '-'} · {entry.created_by_name || '-'}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            <Text style={common.value}>{show(entry.amount)}</Text>
            <Tag label={entry.type === 'in' ? 'MASUK' : 'KELUAR'} severity={entry.type === 'in' ? 'success' : 'danger'} />
          </View>
        </View>
      ))}
    </Card>
  );
}
