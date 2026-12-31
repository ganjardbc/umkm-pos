import { StyleSheet, Text, View } from 'react-native';

import { Card } from '../../../components/Card';
import { common } from '../../../styles/common';
import { colors, font, radius } from '../../../styles/theme';

const STEPS = [
  { title: 'Buka kasir', description: 'Hitung uang di laci, lalu isi sebagai kas awal.' },
  { title: 'Berjualan', description: 'Catat uang keluar dan masuk di Kas Laci.' },
  { title: 'Tutup kasir', description: 'Hitung ulang uang di laci, lalu lihat selisihnya.' },
];

/** Shown before a drawer's first session, in place of the last session card. */
export function SessionGuide() {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>Cara Kerja Kasir</Text>
      <Card style={styles.card}>
        {STEPS.map((step, i) => (
          <View key={step.title} style={[styles.row, i > 0 && styles.divider]}>
            <View style={styles.number}>
              <Text style={styles.numberText}>{i + 1}</Text>
            </View>
            <View style={styles.text}>
              <Text style={common.productName}>{step.title}</Text>
              <Text style={common.muted}>{step.description}</Text>
            </View>
          </View>
        ))}
      </Card>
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
  card: { paddingVertical: 6, paddingHorizontal: 14, gap: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  divider: { borderTopWidth: 1, borderColor: colors.divider },
  number: { width: 30, height: 30, borderRadius: radius.full, backgroundColor: colors.primary50, alignItems: 'center', justifyContent: 'center' },
  numberText: { fontSize: font.label, fontWeight: '700', color: colors.primary },
  text: { flex: 1, gap: 2 },
});
