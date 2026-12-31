import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '../../../components/Avatar';
import { Card } from '../../../components/Card';
import { Icon } from '../../../components/Icon';
import { InfoRow } from '../../../components/InfoRow';
import { Tag } from '../../../components/Tag';
import { time } from '../../../helpers/format';
import { colors, font, radius, tags } from '../../../styles/theme';
import type { Session } from '../helpers/drawer';
import { closeSummary, differenceSeverity, show } from '../helpers/summary';

/** Context before opening: how the previous session of this drawer ended. Tap for the full detail. */
export function LastSessionCard({ session }: { session: Session }) {
  const severity = differenceSeverity(session.cash_difference);
  const difference = Number(session.cash_difference ?? 0);
  const rows = Object.fromEntries(closeSummary(session));
  const owner = session.opened_by?.name ?? '-';
  const closed = session.closed_at
    ? `${new Date(session.closed_at).toLocaleDateString('id-ID', { dateStyle: 'medium' })} · ${time(session.closed_at)}`
    : '-';
  // Cash in and out carry their sign and color, like the close summary.
  const flow = (label: 'Kas Masuk' | 'Kas Keluar', amount: number, sign: string, color: string) => (
    <InfoRow
      label={label}
      value={amount > 0 ? `${sign}${rows[label]}` : rows[label]}
      valueStyle={[styles.value, amount > 0 && { color }]}
    />
  );

  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>Sesi Terakhir</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Lihat detail sesi terakhir"
        onPress={() => router.push(`/cash-session/${session.id}`)}
        style={({ pressed }) => pressed && { opacity: 0.78 }}
      >
        <Card style={styles.card}>
          <View style={styles.identity}>
            <Avatar name={owner} size={40} round />
            <View style={styles.identityText}>
              <Text style={styles.name} numberOfLines={1}>{owner}</Text>
              <Text style={styles.meta} numberOfLines={1}>
                {session.closed_by_system ? 'Ditutup otomatis' : `Ditutup ${session.closed_by?.name ?? ''}`.trim()} · {closed}
              </Text>
            </View>
            {severity && <Tag label={difference === 0 ? 'Kas pas' : show(difference)} severity={severity} />}
          </View>

          <View style={styles.tiles}>
            <View style={[styles.tile, styles.tilePrimary]}>
              <Text style={styles.meta}>Kas Akhir</Text>
              <Text adjustsFontSizeToFit numberOfLines={1} style={styles.tileValue}>{rows['Kas Akhir']}</Text>
            </View>
            <View style={styles.tile}>
              <Text style={styles.meta}>Transaksi</Text>
              <Text style={styles.tileValue}>{session.total_transactions ?? 0}</Text>
            </View>
          </View>

          <View style={styles.breakdown}>
            <InfoRow label="Kas Awal" value={rows['Kas Awal']} valueStyle={styles.value} />
            <InfoRow label="Penjualan Tunai" value={rows['Penjualan Tunai']} valueStyle={styles.value} />
            {flow('Kas Masuk', Number(session.total_cash_in ?? 0), '+', tags.success.fg)}
            {flow('Kas Keluar', Number(session.total_cash_out ?? 0), '−', colors.danger)}
            <View style={styles.dashed} />
            <InfoRow label="Kas Seharusnya" value={rows['Kas Seharusnya']} valueStyle={styles.total} />
          </View>

          <View style={styles.more}>
            <Text style={styles.moreText}>Lihat detail sesi</Text>
            <Icon name="chevronRight" size={10} color={colors.primary600} />
          </View>
        </Card>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  sectionTitle: {
    fontSize: font.caption,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    paddingHorizontal: 2,
  },
  card: { paddingVertical: 14, paddingHorizontal: 14, gap: 12 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  identityText: { flex: 1, gap: 2 },
  name: { fontSize: font.body, fontWeight: '700', color: colors.text },
  meta: { fontSize: font.caption, color: colors.muted },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, borderRadius: radius.xl, backgroundColor: colors.imageBg, paddingVertical: 10, paddingHorizontal: 12, gap: 2 },
  tilePrimary: { backgroundColor: colors.primary50 },
  tileValue: { fontSize: font.title, fontWeight: '800', color: colors.text },
  breakdown: { gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.divider },
  value: { fontSize: font.label, fontWeight: '600', color: colors.text },
  dashed: { borderBottomWidth: 1, borderStyle: 'dashed', borderColor: colors.border },
  total: { fontSize: font.body, fontWeight: '800', color: colors.text },
  more: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingTop: 2 },
  moreText: { fontSize: font.label, fontWeight: '700', color: colors.primary600 },
});
