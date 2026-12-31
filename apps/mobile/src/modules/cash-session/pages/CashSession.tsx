import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AlertInfo } from '../../../components/AlertInfo';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorRetry } from '../../../components/ErrorRetry';
import { Icon } from '../../../components/Icon';
import { Loading } from '../../../components/Loading';
import { PageTitle } from '../../../components/PageTitle';
import { Screen } from '../../../components/Screen';
import { useAuth } from '../../../helpers/auth';
import { time } from '../../../helpers/format';
import { colors, font, radius, tags } from '../../../styles/theme';
import { CashEntryForm } from '../components/CashEntryForm';
import { CloseSessionSheet } from '../components/CloseSessionSheet';
import { DrawerSelect } from '../components/DrawerSelect';
import { LastSessionCard } from '../components/LastSessionCard';
import { OpenSessionSheet } from '../components/OpenSessionSheet';
import { SessionGuide } from '../components/SessionGuide';
import type { DrawerState, Session } from '../helpers/drawer';
import { duration, isOverdue, show } from '../helpers/summary';
import { useDrawer } from '../hooks/useDrawer';
import { CASH_SESSION_CREATE, CASH_SESSION_READ, CASH_SESSION_UPDATE } from '../services/rbac';

/**
 * Drawer status with open and close. Also the locked Kasir screen: `onChange` tells the gate
 * when selling may have changed.
 */
export default function CashSession({ inTab, onChange }: { inTab?: boolean; onChange?: (drawer: DrawerState) => void }) {
  const { outlet, request } = useAuth();
  const { drawer, error, reload, choose } = useDrawer();
  // 'none': this drawer never closed a session. undefined: not looked up, or the lookup failed.
  const [last, setLast] = useState<Session | 'none'>();
  const [sheet, setSheet] = useState<'open' | 'close' | 'entry' | null>(null);
  // Kept apart from the drawer: the close sheet stays open after the session is gone.
  const [closingId, setClosingId] = useState('');
  const [now, setNow] = useState(Date.now());
  const can = (code: string) => !!outlet?.permissions.includes(code);
  const session = drawer?.session;
  const idle = !!drawer && drawer.required && !drawer.needsDrawer && !session;

  useEffect(() => {
    if (drawer) onChange?.(drawer);
    setNow(Date.now());
    setLast(undefined);
    if (!idle || !outlet || !can(CASH_SESSION_READ)) return;
    let active = true;
    // Context for the next opening only, so a failure just hides the card.
    request<{ data: Session[] }>(`/cash-sessions?outlet_id=${outlet.id}&status=closed&limit=1&wallet_id=${drawer.drawerId}`)
      .then(async ({ data }) => (data[0] ? await request<Session>(`/cash-sessions/${data[0].id}`) : ('none' as const)))
      .then((found) => active && setLast(found))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [drawer]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  if (!outlet) return null;

  const done = () => {
    setSheet(null);
    reload();
  };
  const lastSession = last && last !== 'none' ? last : null;

  return (
    <Screen
      inTab={inTab}
      footer={
        idle && can(CASH_SESSION_CREATE) ? (
          <Button title="Buka Kasir" onPress={() => setSheet('open')} />
        ) : session && can(CASH_SESSION_UPDATE) ? (
          <Button
            title="Tutup Kasir"
            variant="danger"
            onPress={() => {
              setClosingId(session.id);
              setSheet('close');
            }}
          />
        ) : undefined
      }
    >
      <View style={styles.headerRow}>
        <PageTitle title="Kasir" />
        {can(CASH_SESSION_READ) && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Riwayat Kasir"
            onPress={() => router.push('/cash-session/history')}
            style={({ pressed }) => [styles.historyBtn, pressed && { opacity: 0.75 }]}
          >
            <Icon name="clock" size={14} color={colors.text} />
            <Text style={styles.historyText}>Riwayat</Text>
          </Pressable>
        )}
      </View>
      {!!error && <ErrorRetry message={error} onRetry={reload} />}
      {!drawer && !error && <Loading />}
      {drawer && <DrawerSelect drawer={drawer} onChange={choose} />}

      {drawer?.needsDrawer && (
        <AlertInfo severity="info" icon="info" title="Pilih laci kasir" description="Outlet ini punya lebih dari satu laci. Pilih laci yang dipakai perangkat ini." />
      )}

      {drawer && !drawer.required && !drawer.needsDrawer && (
        <EmptyState
          icon="lockOpen"
          title="Buka/tutup kasir tidak diwajibkan"
          description="Outlet ini langsung berjualan tanpa membuka kasir. Penjualan tunai tetap masuk saldo laci, tetapi uangnya tidak dihitung per sesi."
        />
      )}

      {idle && (
        <>
          {drawer.previousUncounted && (
            <AlertInfo severity="warn" icon="warning" description="Sesi sebelumnya belum dihitung. Hitung uang di laci sebelum membuka kasir." />
          )}
          <Card style={styles.sessionCard}>
            <View style={styles.statusTitleRow}>
              <View style={[styles.statusDot, { backgroundColor: colors.faint }]} />
              <Text style={styles.statusTitle}>Kasir belum dibuka</Text>
            </View>
            <Text style={styles.statusMeta}>
              {!can(CASH_SESSION_CREATE)
                ? 'Anda tidak memiliki akses untuk membuka kasir. Hubungi pemilik outlet.'
                : last === 'none'
                  ? 'Buka kasir untuk memulai sesi pertama di laci ini.'
                  : 'Cocokkan uang di laci, lalu buka kasir.'}
            </Text>
          </Card>
          {last === 'none' && <SessionGuide />}
          {lastSession && <LastSessionCard session={lastSession} />}
          {lastSession && can(CASH_SESSION_UPDATE) && (
            <Button title="Setor / Ambil Uang" icon="wallet" variant="outline" onPress={() => setSheet('entry')} />
          )}
        </>
      )}

      {session && (
        <>
          {isOverdue(session.opened_at, now) && (
            <AlertInfo severity="warn" icon="warning" title="Kasir belum ditutup?" description={`Sesi ini sudah berjalan ${duration(session.opened_at, now)}.`} />
          )}
          <Card style={styles.sessionCard}>
            <View style={styles.statusTop}>
              <View style={styles.statusTitleRow}>
                <View style={[styles.statusDot, { backgroundColor: tags.success.fg }]} />
                <Text style={styles.statusTitle}>Kasir Sedang Buka</Text>
              </View>
              <View style={[styles.durationPill, { backgroundColor: tags.success.bg }]}>
                <Text style={[styles.durationText, { color: tags.success.fg }]}>{duration(session.opened_at, now)}</Text>
              </View>
            </View>
            <Text style={styles.statusMeta}>
              Dibuka oleh {session.opened_by?.name ?? '-'} · pukul {time(session.opened_at)}
            </Text>

            <View style={styles.strip}>
              <View style={styles.stripCol}>
                <Text style={styles.stripLabel}>Kas Awal</Text>
                <Text adjustsFontSizeToFit numberOfLines={1} style={styles.stripVal}>{show(session.opening_cash)}</Text>
              </View>
              <View style={[styles.stripCol, styles.stripColRight]}>
                <Text style={styles.stripLabel}>Transaksi</Text>
                <Text style={styles.stripVal}>{session.total_transactions ?? 0}</Text>
              </View>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Buka Kas Laci, masuk ${show(session.total_cash_in ?? 0)}, keluar ${show(session.total_cash_out ?? 0)}`}
              onPress={() => router.push('/cash-session/cash')}
              style={({ pressed }) => [styles.cashRow, pressed && { opacity: 0.7 }]}
            >
              <Icon name="wallet" size={16} color={colors.primary600} />
              <View style={styles.cashBody}>
                <Text style={styles.cashTitle}>Kas Laci</Text>
                <Text style={styles.stripLabel}>
                  +{show(session.total_cash_in ?? 0)} masuk · −{show(session.total_cash_out ?? 0)} keluar
                </Text>
              </View>
              <Icon name="chevronRight" size={12} color={colors.faint} />
            </Pressable>
          </Card>
        </>
      )}

      {sheet === 'open' && <OpenSessionSheet onClose={done} onDone={done} />}
      {sheet === 'close' && <CloseSessionSheet sessionId={closingId} onClosed={reload} onClose={() => setSheet(null)} />}
      {sheet === 'entry' && lastSession?.wallet && (
        <CashEntryForm walletId={lastSession.wallet.id} initialType="out" onDone={done} onClose={() => setSheet(null)} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  historyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: radius.full,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  historyText: { fontSize: font.label, fontWeight: '600', color: colors.text },

  sessionCard: { paddingVertical: 15, paddingHorizontal: 16, gap: 6 },
  statusTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  statusTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  statusDot: { width: 8, height: 8, borderRadius: radius.full },
  statusTitle: { fontSize: font.body, fontWeight: '700', color: colors.text },
  durationPill: { paddingVertical: 3, paddingHorizontal: 10, borderRadius: radius.full },
  durationText: { fontSize: 11, fontWeight: '700' },
  statusMeta: { fontSize: font.caption, color: colors.muted },

  strip: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  cashRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  cashBody: { flex: 1, gap: 2 },
  cashTitle: { fontSize: font.label, fontWeight: '700', color: colors.text },
  stripCol: { flex: 1, gap: 2 },
  stripColRight: { alignItems: 'flex-end' },
  stripLabel: { fontSize: font.caption, color: colors.muted },
  stripVal: { fontSize: font.lead, fontWeight: '800', color: colors.text },
});
