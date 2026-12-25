import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ErrorRetry } from '../../../components/ErrorRetry';
import { Icon } from '../../../components/Icon';
import { useAuth } from '../../../helpers/auth';
import { rupiah } from '../../../helpers/format';
import { colors, font, radius, tags } from '../../../styles/theme';
import { DASHBOARD_READ, STOCK_READ } from '../services/rbac';
import { useFocusEffect } from '../../../helpers/useFocusEffect';

type Summary = { total_sales: number; total_transactions: number };
type Today = { sales: number; transactions: number; lowStock: number };

// Local calendar date: toISOString() would shift to UTC.
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Today's figures on the cashier screen; nothing without `dashboard.read`. The caller remounts it per outlet. */
export function TodaySummary() {
  const { outlet, request } = useAuth();
  const [today, setToday] = useState<Today | null>(null);
  const [error, setError] = useState('');
  const allowed = !!outlet?.permissions.includes(DASHBOARD_READ);

  const load = async () => {
    if (!allowed) return;
    setError('');
    const date = ymd(new Date());
    try {
      const [summary, stock] = await Promise.all([
        request<Summary>(`/reports/summary?date_from=${date}&date_to=${date}&outlet_id=${outlet?.id}`),
        // Needs stock.read; without it the warning is simply left out.
        outlet?.permissions.includes(STOCK_READ)
          ? request<{ meta: { total: number } }>(`/stock/inventory?outlet_id=${outlet.id}&low_stock_only=true&limit=1`).catch(() => null)
          : null,
      ]);
      setToday({ sales: summary.total_sales, transactions: summary.total_transactions, lowStock: stock?.meta.total ?? 0 });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  // Also reloads on return, so a sale just made is counted.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [outlet?.id]),
  );

  if (!allowed) return null;
  if (error) return <ErrorRetry message={`Ringkasan hari ini gagal dimuat. ${error}`} onRetry={load} />;

  const low = today?.lowStock ?? 0;

  return (
    <View style={styles.hero}>
      {/* Decoration only, clipped by the hero. */}
      <View style={[styles.ring, { width: 130, height: 130, top: -55, right: -30 }]} />
      <View style={[styles.ring, { width: 90, height: 90, bottom: -50, right: 60 }]} />
      <Text style={styles.text}>Penjualan hari ini</Text>
      <Text adjustsFontSizeToFit numberOfLines={1} style={styles.value}>{today ? rupiah(today.sales) : '...'}</Text>
      <View style={styles.pills}>
        <View style={[styles.pill, styles.glass]}>
          <Icon name="cart" size={12} color={colors.white} />
          <Text style={styles.text}>{today ? today.transactions : '...'} transaksi</Text>
        </View>
        {low > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${low} stok menipis, buka Produk`}
            hitSlop={10}
            onPress={() => router.push('/products')}
            style={[styles.pill, styles.low]}
          >
            <Icon name="warning" size={12} color={tags.danger.fg} />
            <Text style={[styles.text, { color: tags.danger.fg }]}>{low} stok menipis</Text>
            <Icon name="chevronRight" size={10} color={tags.danger.fg} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Darker than the brand orange so the white text stays readable.
  hero: { backgroundColor: tags.warn.fg, borderRadius: 20, padding: 16, gap: 6, overflow: 'hidden' },
  ring: { position: 'absolute', borderRadius: radius.full, backgroundColor: 'rgba(255,255,255,0.12)' },
  text: { fontSize: font.label, fontWeight: '600', color: colors.white },
  value: { fontSize: 32, fontWeight: '800', color: colors.white },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 10, borderRadius: radius.full },
  glass: { backgroundColor: 'rgba(255,255,255,0.18)' },
  low: { backgroundColor: colors.white },
});
