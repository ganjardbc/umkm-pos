import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar } from '../../../components/Avatar';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { ErrorText } from '../../../components/ErrorText';
import { Icon, type IconName } from '../../../components/Icon';
import { Loading } from '../../../components/Loading';
import { LoadingOverlay } from '../../../components/LoadingOverlay';
import { PageTitle } from '../../../components/PageTitle';
import { Screen } from '../../../components/Screen';
import { Tag } from '../../../components/Tag';
import { useAuth } from '../../../helpers/auth';
import { dateTime, rupiah } from '../../../helpers/format';
import { useDelete } from '../../../helpers/useDelete';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { common } from '../../../styles/common';
import { colors, font, radius, stats } from '../../../styles/theme';
import { CUSTOMER_DELETE, CUSTOMER_UPDATE } from '../../transaction/services/rbac';
import { PAYMENT_LABELS } from '../../transaction/utils/receipt';
import { CustomerFormSheet } from '../components/CustomerFormSheet';

type Detail = {
  name: string;
  phone?: string | null;
  note?: string | null;
  id: string;
  stats: { transaction_count: number; total_spent: string | number; last_visit?: string | null };
  recent_transactions: {
    id: string;
    created_at: string;
    total_amount: string | number;
    payment_method?: string | null;
    is_cancelled?: boolean;
    outlets?: { name: string } | null;
  }[];
};

export default function CustomerDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { outlet, request } = useAuth();
  const [customer, setCustomer] = useState<Detail | null>(null);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    request<Detail>(`/customers/${id}`)
      .then(setCustomer)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  };

  useFocusEffect(useCallback(load, [id]));

  const [editing, setEditing] = useState(false);
  const { remove, deleting, error: deleteError } = useDelete(router.back);
  const can = (code: string) => !!outlet?.permissions.includes(code);

  const infoRows: { icon: IconName; color: string; bg: string; label: string; value: string }[] = customer
    ? [
        { icon: 'phone', color: stats.green, bg: '#f0fdf4', label: 'Telepon', value: customer.phone || 'Tanpa nomor' },
        {
          icon: 'clock',
          color: stats.blue,
          bg: '#eff6ff',
          label: 'Kunjungan Terakhir',
          value: customer.stats.last_visit ? dateTime(customer.stats.last_visit) : 'Belum pernah',
        },
        ...(customer.note
          ? [{ icon: 'info' as IconName, color: stats.purple, bg: '#f5f3ff', label: 'Catatan', value: customer.note }]
          : []),
      ]
    : [];

  return (
    <View style={common.fill}>
      <Screen
        footer={customer && can(CUSTOMER_UPDATE) ? <Button title="Ubah Pelanggan" onPress={() => setEditing(true)} /> : undefined}
      >
        <PageTitle title="Detail Pelanggan" />
        {!!error && <ErrorRetry message={`Gagal memuat pelanggan. ${error}`} onRetry={load} />}
        {!customer && !error && <Loading />}
        {customer && (
          <>
            {/* Customer Identity (no card wrapper, round avatar on right) */}
            <View style={styles.heroSection}>
              <View style={styles.heroTop}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text accessibilityRole="header" style={common.title} numberOfLines={2}>{customer.name}</Text>
                  <Text style={common.muted} numberOfLines={1}>{customer.phone || 'Tanpa nomor'}</Text>
                </View>
                <Avatar name={customer.name} size={64} round />
              </View>
            </View>

            {/* Spending Highlights */}
            <View style={styles.highlightRow}>
              <View style={[styles.highlightCard, styles.highlightAccent]}>
                <View style={[styles.miniIcon, { backgroundColor: colors.primary50 }]}>
                  <Icon name="wallet" size={16} color={colors.primary600} />
                </View>
                <Text style={common.muted}>Total Belanja</Text>
                <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
                  {rupiah(customer.stats.total_spent)}
                </Text>
              </View>

              <View style={styles.highlightCard}>
                <View style={[styles.miniIcon, { backgroundColor: '#eff6ff' }]}>
                  <Icon name="cart" size={16} color={stats.blue} />
                </View>
                <Text style={common.muted}>Transaksi</Text>
                <Text style={styles.statValue}>{customer.stats.transaction_count}×</Text>
              </View>
            </View>

            {/* Contact & Note Info */}
            <Card style={styles.sectionCard}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>Informasi Pelanggan</Text>
              {infoRows.map((item, i) => (
                <View key={item.label} style={[styles.infoRow, i > 0 && styles.rowDivider]}>
                  <View style={[styles.rowIcon, { backgroundColor: item.bg }]}>
                    <Icon name={item.icon} size={16} color={item.color} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={common.muted}>{item.label}</Text>
                    <Text style={common.message}>{item.value}</Text>
                  </View>
                </View>
              ))}
            </Card>

            {/* Recent Transactions */}
            <Text accessibilityRole="header" style={common.bold}>
              Riwayat Terakhir{customer.recent_transactions.length ? ` (${customer.recent_transactions.length})` : ''}
            </Text>
            {!customer.recent_transactions.length && (
              <EmptyState icon="list" title="Belum ada transaksi" description="Belanja pelanggan ini akan tampil di sini." />
            )}
            {customer.recent_transactions.length > 0 && (
              <Card style={styles.sectionCard}>
                {customer.recent_transactions.map((sale, i) => (
                  <View key={sale.id} style={[styles.txRow, i > 0 && styles.rowDivider]}>
                    <View style={{ flex: 1, gap: 3 }}>
                      <View style={styles.txTop}>
                        <Text style={common.productName} numberOfLines={1}>{dateTime(sale.created_at)}</Text>
                        {sale.is_cancelled && <Tag label="Batal" severity="danger" />}
                      </View>
                      <Text style={common.muted} numberOfLines={1}>
                        {sale.outlets?.name ?? '-'} · {sale.payment_method ? (PAYMENT_LABELS[sale.payment_method] ?? sale.payment_method) : 'Pending'}
                      </Text>
                    </View>
                    <Text style={[common.price, sale.is_cancelled && { color: colors.faint, textDecorationLine: 'line-through' }]}>
                      {rupiah(sale.total_amount)}
                    </Text>
                  </View>
                ))}
              </Card>
            )}

            {can(CUSTOMER_DELETE) && (
              <View style={{ marginTop: 8 }}>
                <Button
                  title="Hapus Pelanggan"
                  variant="danger"
                  disabled={deleting}
                  onPress={() =>
                    remove(
                      `/customers/${id}`,
                      'Hapus Pelanggan?',
                      `${customer.name}. Transaksinya tetap ada, tanpa tautan ke pelanggan.`,
                    )
                  }
                />
              </View>
            )}
            {!!deleteError && <ErrorText>{deleteError}</ErrorText>}
          </>
        )}
      </Screen>
      {editing && customer && (
        <CustomerFormSheet
          customer={customer}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            load();
          }}
        />
      )}
      <LoadingOverlay visible={deleting} label="Menghapus..." />
    </View>
  );
}

const styles = StyleSheet.create({
  heroSection: { paddingHorizontal: 2, paddingVertical: 4 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },

  highlightRow: { flexDirection: 'row', gap: 10 },
  highlightCard: {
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
  highlightAccent: { borderColor: colors.primary50, backgroundColor: colors.primary25 },
  miniIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  statValue: { fontSize: font.lead, fontWeight: '700', color: colors.text },

  sectionCard: { paddingVertical: 14, paddingHorizontal: 14, gap: 4 },
  sectionTitle: {
    fontSize: font.caption,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  txRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  txTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowDivider: { borderTopWidth: 1, borderColor: colors.divider },
  rowIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
