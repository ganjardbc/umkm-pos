import { Redirect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Card } from '../../../components/Card';
import { DateRangeField } from '../../../components/DateRangeField';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { FilterChips } from '../../../components/FilterChips';
import { Icon } from '../../../components/Icon';
import { Loading } from '../../../components/Loading';
import { Screen } from '../../../components/Screen';
import { useAuth } from '../../../helpers/auth';
import { lastDays, sameDay, ymd, type Range } from '../../../helpers/calendar';
import { rupiah } from '../../../helpers/format';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { common } from '../../../styles/common';
import { colors, font, radius, stats } from '../../../styles/theme';
import { READ } from '../services/rbac';

type OutletRow = {
  outlet_id: string;
  outlet_name: string;
  total_revenue: number;
  total_transactions: number;
};

const PERIODS = [
  { days: 0, label: 'Hari ini' },
  { days: 6, label: '7 hari' },
  { days: 30, label: '30 hari' },
];

// Mirrors the web's /reports/outlets.
export default function OutletsReport() {
  const { outlet, request } = useAuth();
  const [range, setRange] = useState<{ from: Date; to: Date }>(() => lastDays(30));
  const [rows, setRows] = useState<OutletRow[] | null>(null);
  const [error, setError] = useState('');
  const latest = useRef(0);
  const allowed = !!outlet?.permissions.includes(READ);

  const selectedPreset = PERIODS.find((p) => {
    const preset = lastDays(p.days);
    return sameDay(range.from, preset.from) && sameDay(range.to, preset.to);
  })?.days ?? -1;

  const load = async () => {
    if (!allowed || !outlet) return;
    const id = ++latest.current;
    setError('');
    setRows(null);
    const query = `date_from=${ymd(range.from)}&date_to=${ymd(range.to)}&outlet_id=${outlet.id}`;
    try {
      const data = await request<OutletRow[]>(`/reports/outlet-comparison?${query}`);
      if (id === latest.current) {
        setRows([...data].sort((a, b) => Number(b.total_revenue) - Number(a.total_revenue)));
      }
    } catch (e) {
      if (id === latest.current) setError(e instanceof Error ? e.message : String(e));
    }
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, [outlet?.id, ymd(range.from), ymd(range.to)]),
  );

  if (!allowed) return <Redirect href="/" />;

  const onRangeChange = (next: Range) => {
    if (next.from) setRange({ from: next.from, to: next.to ?? next.from });
  };

  const totalRevenue = (rows ?? []).reduce((sum, r) => sum + Number(r.total_revenue), 0);
  const totalTx = (rows ?? []).reduce((sum, r) => sum + Number(r.total_transactions), 0);
  const maxRevenue = rows ? Math.max(0, ...rows.map((r) => Number(r.total_revenue))) : 0;

  return (
    <Screen title="Laporan Outlet">
      <View style={{ gap: 8 }}>
        <FilterChips
          items={PERIODS.map((p) => ({ value: p.days, label: p.label }))}
          selected={selectedPreset}
          onSelect={(d) => setRange(lastDays(d))}
        />
        <DateRangeField title="Periode" value={range} onChange={onRangeChange} allowClear={false} />
      </View>

      {!!error && <ErrorRetry message={`Gagal memuat laporan. ${error}`} onRetry={load} />}
      {!rows && !error && <Loading />}

      {rows && rows.length > 0 && (
        <View style={styles.summaryRow}>
          <View style={[styles.summaryCard, styles.summaryAccent]}>
            <View style={[styles.miniIcon, { backgroundColor: colors.primary50 }]}>
              <Icon name="wallet" size={16} color={colors.primary600} />
            </View>
            <Text style={common.muted}>Total Pendapatan</Text>
            <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
              {rupiah(totalRevenue)}
            </Text>
          </View>
          <View style={styles.summaryCard}>
            <View style={[styles.miniIcon, { backgroundColor: '#eff6ff' }]}>
              <Icon name="cart" size={16} color={stats.blue} />
            </View>
            <Text style={common.muted}>Total Transaksi</Text>
            <Text style={styles.statValue}>{totalTx.toLocaleString('id-ID')}×</Text>
          </View>
        </View>
      )}

      {rows && (
        <Card style={styles.sectionCard}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>Perbandingan Outlet</Text>
          {!rows.length && (
            <EmptyState
              icon="sitemap"
              title="Belum ada transaksi"
              description="Belum ada transaksi pada rentang tanggal ini."
            />
          )}
          {rows.map((o, i) => {
            const rev = Number(o.total_revenue);
            const pct = totalRevenue > 0 ? Math.round((rev / totalRevenue) * 100) : 0;
            const barWidth = maxRevenue > 0 ? (rev / maxRevenue) * 100 : 0;
            const isTop = i === 0 && rows.length > 1;
            return (
              <View key={o.outlet_id} style={[styles.outletRow, i > 0 && styles.rowDivider]}>
                <View style={styles.outletHead}>
                  <View style={[styles.rankBadge, isTop && styles.rankTop]}>
                    <Text style={[styles.rankText, isTop && { color: colors.white }]}>#{i + 1}</Text>
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={common.productName} numberOfLines={1}>{o.outlet_name}</Text>
                    <Text style={common.muted}>{o.total_transactions} transaksi · {pct}%</Text>
                  </View>
                  <Text style={common.price}>{rupiah(rev)}</Text>
                </View>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${barWidth}%` }]} />
                </View>
              </View>
            );
          })}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  summaryRow: { flexDirection: 'row', gap: 10 },
  summaryCard: {
    flex: 1,
    gap: 6,
    padding: 14,
    borderRadius: radius.xl,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.divider,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  summaryAccent: { borderColor: colors.primary50, backgroundColor: colors.primary25 },
  miniIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  statValue: { fontSize: font.lead, fontWeight: '700', color: colors.text },

  sectionCard: { paddingVertical: 14, paddingHorizontal: 14, gap: 6 },
  sectionTitle: {
    fontSize: font.caption,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  outletRow: { gap: 8, paddingVertical: 10 },
  rowDivider: { borderTopWidth: 1, borderColor: colors.divider },
  outletHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rankBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: colors.primary50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankTop: { backgroundColor: colors.primary },
  rankText: { fontSize: font.caption, fontWeight: '700', color: colors.primary600 },
  track: { height: 7, borderRadius: radius.full, backgroundColor: colors.primary50, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.full, backgroundColor: colors.primary },
});
