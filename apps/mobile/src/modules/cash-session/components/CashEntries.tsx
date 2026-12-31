import { StyleSheet, Text, View } from 'react-native';

import { Card } from '../../../components/Card';
import { dateTime } from '../../../helpers/format';
import { colors, font, radius, tags } from '../../../styles/theme';
import { categoryLabel } from '../helpers/categories';
import { show, type Money } from '../helpers/summary';

export type CashEntryRow = {
  id: string;
  type: 'in' | 'out';
  amount: Money;
  category: string;
  category_name?: string | null;
  note?: string | null;
  is_reversal?: boolean;
  is_reversed?: boolean;
  created_at?: string;
  created_by_name?: string | null;
};

/** "Catatan Kas", as on the web. */
export function CashEntries({
  entries,
}: {
  entries: CashEntryRow[];
}) {
  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Catatan Kas</Text>
      </View>
      <Card style={styles.card}>
        {!entries.length && (
          <Text style={styles.empty}>Belum ada catatan kas masuk atau keluar.</Text>
        )}
        {entries.map((entry, idx) => {
          const isIn = entry.type === 'in';
          return (
            <View key={entry.id} style={[styles.row, idx > 0 && styles.rowBorder]}>
              <View style={[styles.dirBadge, { backgroundColor: isIn ? tags.success.bg : '#fef2f2' }]}>
                <Text style={[styles.dirSign, { color: isIn ? tags.success.fg : colors.danger }]}>
                  {isIn ? '+' : '−'}
                </Text>
              </View>
              <View style={styles.info}>
                <Text style={styles.reason} numberOfLines={2}>
                  {entry.category_name || categoryLabel(entry.category)}
                  {entry.is_reversal ? ' · Koreksi' : entry.is_reversed ? ' · Dikoreksi' : ''}
                </Text>
                {!!entry.note && <Text style={styles.meta} numberOfLines={2}>{entry.note}</Text>}
                <Text style={styles.meta} numberOfLines={1}>
                  {entry.created_at ? dateTime(entry.created_at) : '-'} · {entry.created_by_name || '-'}
                </Text>
              </View>
              <Text style={[styles.amount, { color: isIn ? tags.success.fg : colors.danger }]}>
                {isIn ? '+' : '−'}{show(entry.amount)}
              </Text>
            </View>
          );
        })}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  sectionTitle: {
    fontSize: font.caption,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  card: { paddingVertical: 0, paddingHorizontal: 0, gap: 0, overflow: 'hidden' },
  empty: { padding: 16, fontSize: font.label, color: colors.muted, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.divider },
  dirBadge: {
    width: 30,
    height: 30,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dirSign: { fontSize: font.lead, fontWeight: '800', lineHeight: 20 },
  info: { flex: 1, gap: 2 },
  reason: { fontSize: font.body, fontWeight: '600', color: colors.text },
  meta: { fontSize: font.caption, color: colors.muted },
  amount: { fontSize: font.body, fontWeight: '700' },
});
