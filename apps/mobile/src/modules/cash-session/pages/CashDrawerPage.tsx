import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { Icon } from '../../../components/Icon';
import { InfoRow } from '../../../components/InfoRow';
import { Loading } from '../../../components/Loading';
import { Screen } from '../../../components/Screen';
import { useAuth } from '../../../helpers/auth';
import { money } from '../../../helpers/format';
import { colors, font, radius, tags } from '../../../styles/theme';
import { CashEntries, type CashEntryRow } from '../components/CashEntries';
import { CashEntryForm } from '../components/CashEntryForm';
import type { Session } from '../helpers/drawer';
import { show } from '../helpers/summary';
import { useDrawer } from '../hooks/useDrawer';
import { CASH_SESSION_UPDATE } from '../services/rbac';

/** Kas Laci: expected cash with its breakdown, and the drawer's money in and out. */
export default function CashDrawerPage() {
  const { outlet } = useAuth();
  const { drawer, error, reload } = useDrawer();
  const [sheet, setSheet] = useState<'in' | 'out' | null>(null);
  const session = drawer?.session as (Session & { cash_entries: CashEntryRow[] }) | null | undefined;
  const canRecord = !!session?.wallet && !!outlet?.permissions.includes(CASH_SESSION_UPDATE);

  if (!outlet) return null;

  const count = (type: 'in' | 'out') => session?.cash_entries.filter((e) => e.type === type).length ?? 0;
  const totalIn = Number(session?.total_cash_in ?? 0);
  const totalOut = Number(session?.total_cash_out ?? 0);
  // Null without the permission to see it: the server keeps the count blind.
  const expected = session?.expected_cash_live;

  return (
    <Screen
      title="Kas Laci"
      footer={
        canRecord ? (
          <View style={styles.footerRow}>
            <Button title="+ Kas Masuk" onPress={() => setSheet('in')} style={styles.flexBtn} />
            <Button title="- Kas Keluar" variant="danger" onPress={() => setSheet('out')} style={styles.flexBtn} />
          </View>
        ) : undefined
      }
    >
      {!!error && <ErrorRetry message={error} onRetry={reload} />}
      {!drawer && !error && <Loading />}

      {drawer && !session && (
        <EmptyState
          icon="wallet"
          title={drawer.needsDrawer ? 'Pilih laci kasir' : drawer.required ? 'Kasir belum dibuka' : 'Kas laci tidak dihitung per sesi'}
          description={
            drawer.needsDrawer
              ? 'Pilih laci yang dipakai perangkat ini di halaman Kasir.'
              : drawer.required
                ? 'Buka kasir terlebih dahulu untuk mencatat kas masuk dan kas keluar.'
                : 'Outlet ini tidak mewajibkan buka/tutup kasir.'
          }
          action={drawer.required || drawer.needsDrawer ? { title: 'Buka Halaman Kasir', onPress: () => router.push('/cash-session') } : undefined}
        />
      )}

      {session && (
        <>
          {expected != null ? (
            <Card style={styles.expectedCard}>
              <Text style={styles.expectedLabel}>Kas Seharusnya</Text>
              <Text adjustsFontSizeToFit numberOfLines={1} style={styles.expectedAmount}>{show(expected)}</Text>
              <InfoRow label="Kas Awal" value={show(session.opening_cash)} />
              <InfoRow label="Penjualan Tunai" value={show(money(Number(expected) - Number(session.opening_cash ?? 0) - totalIn + totalOut))} />
              <InfoRow label="Kas Masuk" value={show(totalIn)} />
              <InfoRow label="Kas Keluar" value={show(totalOut)} />
            </Card>
          ) : (
            <View style={styles.hiddenBar}>
              <Icon name="eyeSlash" size={14} color={colors.muted} />
              <Text style={styles.hiddenText}>Kas seharusnya disembunyikan · Kas Awal {show(session.opening_cash)}</Text>
            </View>
          )}

          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Kas Masuk</Text>
              <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.summaryVal, { color: tags.success.fg }]}>{show(totalIn)}</Text>
              <Text style={styles.summaryHint}>{count('in')} catatan</Text>
            </View>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>Kas Keluar</Text>
              <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.summaryVal, { color: colors.danger }]}>{show(totalOut)}</Text>
              <Text style={styles.summaryHint}>{count('out')} catatan</Text>
            </View>
          </View>

          {/* The API sends the oldest first. */}
          <CashEntries entries={[...session.cash_entries].reverse()} />
        </>
      )}

      {sheet && session?.wallet && (
        <CashEntryForm
          walletId={session.wallet.id}
          initialType={sheet}
          onClose={() => setSheet(null)}
          onDone={() => {
            setSheet(null);
            reload();
          }}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  expectedCard: { paddingVertical: 15, paddingHorizontal: 16, gap: 4 },
  expectedLabel: { fontSize: font.caption, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  expectedAmount: { fontSize: 28, fontWeight: '800', color: colors.text, letterSpacing: -0.5, marginTop: 2 },

  hiddenBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: colors.imageBg,
  },
  hiddenText: { flex: 1, fontSize: font.caption, color: colors.muted },

  summaryRow: { flexDirection: 'row', gap: 10 },
  summaryCard: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.divider,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 3,
  },
  summaryLabel: { fontSize: font.caption, fontWeight: '600', color: colors.muted },
  summaryVal: { fontSize: font.lead, fontWeight: '800', color: colors.text },
  summaryHint: { fontSize: 11, color: colors.faint },

  footerRow: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },
});
