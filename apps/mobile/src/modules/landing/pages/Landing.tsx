import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card } from '../../../components/Card';
import { showAlert } from '../../../components/ConfirmDialog';
import { Icon, type IconName } from '../../../components/Icon';
import { Screen } from '../../../components/Screen';
import { useAuth } from '../../../helpers/auth';
import { ymd } from '../../../helpers/calendar';
import { rupiah } from '../../../helpers/format';
import { useFocusEffect } from '../../../helpers/useFocusEffect';
import { common } from '../../../styles/common';
import { colors, font, radius, tags } from '../../../styles/theme';
import { CATEGORY_READ, PRODUCT_READ, SELL } from '../../cashier/services/rbac';
import { CashiersCard } from '../../dashboard/components/CashiersCard';
import { DASHBOARD_READ, STOCK_READ } from '../../dashboard/services/rbac';
import { READ as MERCHANT_READ } from '../../merchants/services/rbac';
import { QrSheet } from '../../outlet/components/QrSheet';
import { READ as OUTLET_READ } from '../../outlet/services/rbac';
import { EXPORT as REPORT_EXPORT, READ as REPORT_READ } from '../../reports/services/rbac';
import { DueCard } from '../../purchase/components/DueCard';
import { READ as PURCHASE_READ } from '../../purchase/services/rbac';
import { READ as WALLET_READ } from '../../wallet/services/rbac';
import { OpenSessionSheet } from '../../cash-session/components/OpenSessionSheet';
import { loadDrawer } from '../../cash-session/services/api';
import { CASH_SESSION_CREATE, CASH_SESSION_READ } from '../../cash-session/services/rbac';
import { CUSTOMER_READ } from '../../transaction/services/rbac';
import { READ as USER_READ } from '../../user/services/rbac';
import { PRODUCT_CREATE, USER_CREATE } from '../services/rbac';

type Today = { sales: number; transactions: number; lowStock: number };
type DrawerSnap = {
  open: boolean;
  expectedCash: number | null;
  openingCash: number;
  cashIn: number;
  cashOut: number;
};
type Tile = {
  show: boolean;
  label: string;
  icon: IconName;
  tint: string;
  bg: string;
  route: string;
  /** Cut the label on one line instead of wrapping it. */
  truncate?: boolean;
  /** Instead of opening `route`. */
  onPress?: () => void;
};

function greeting(hour: number) {
  if (hour < 11) return 'Selamat pagi';
  if (hour < 15) return 'Selamat siang';
  if (hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}

const DRAWER = {
  open: { bg: colors.white, border: colors.divider, iconBg: colors.primary50, fg: colors.primary },
  closed: { bg: '#fffbeb', border: '#fde68a', iconBg: '#fef3c7', fg: '#b45309' },
};

const TINT = {
  brand: { fg: colors.primary600, bg: colors.primary50 },
  blue: { fg: '#2563eb', bg: '#eff6ff' },
  green: { fg: '#16a34a', bg: '#f0fdf4' },
  purple: { fg: '#7c3aed', bg: '#f5f3ff' },
  amber: { fg: '#d97706', bg: '#fffbeb' },
  slate: { fg: '#475569', bg: '#f1f5f9' },
};

// Home hub: today's snapshot, quick actions, and grouped icon-grid launcher for all merchant menus.
export default function Home() {
  const { session, outlet, request } = useAuth();
  const [today, setToday] = useState<Today | null>(null);
  const [drawer, setDrawer] = useState<DrawerSnap | null>(null);
  // The outlet sells without opening a cashier, so there is no drawer to offer.
  const [sessionOff, setSessionOff] = useState(false);
  const [openSheet, setOpenSheet] = useState(false);
  // The QR sheet of the active outlet, once its secret code is loaded.
  const [qr, setQr] = useState<{ name: string; guest_session_secret?: string | null } | null>(null);
  // How many of each exist. Missing: not loaded, or this role cannot read it.
  const [counts, setCounts] = useState<{ products?: number; users?: number; sales?: number }>({});
  const [reloadTick, setReloadTick] = useState(0);

  const can = (code: string) => !!outlet?.permissions.includes(code);
  const canDashboard = can(DASHBOARD_READ);
  const canDrawer = can(CASH_SESSION_READ);
  const canOpenDrawer = can(CASH_SESSION_CREATE);

  // Clear previous outlet's figures immediately when switching outlets.
  useEffect(() => {
    setToday(null);
    setDrawer(null);
    setSessionOff(false);
    setCounts({});
    setOpenSheet(false);
    setQr(null);
  }, [outlet?.id]);

  useFocusEffect(
    useCallback(() => {
      if (!outlet) return;
      let active = true;
      const date = ymd(new Date());

      if (canDashboard) {
        Promise.all([
          request<{ total_sales: number; total_transactions: number }>(
            `/reports/summary?date_from=${date}&date_to=${date}&outlet_id=${outlet.id}`,
          ).catch(() => null),
          can(STOCK_READ)
            ? request<{ meta: { total: number } }>(
                `/stock/inventory?outlet_id=${outlet.id}&low_stock_only=true&limit=1`,
              ).catch(() => null)
            : null,
        ]).then(([summary, stock]) => {
          if (!active || !summary) return;
          setToday({
            sales: summary.total_sales,
            transactions: summary.total_transactions,
            lowStock: stock?.meta.total ?? 0,
          });
        });
      } else {
        setToday(null);
      }

      const count = (path: string) =>
        request<{ meta: { total: number } }>(`${path}?limit=1`)
          .then((r) => r.meta.total)
          .catch(() => undefined);
      Promise.all([
        can(PRODUCT_CREATE) ? count('/products') : undefined,
        can(USER_CREATE) ? count('/users') : undefined,
        can(SELL) ? count('/transactions') : undefined,
      ]).then(([products, users, sales]) => active && setCounts({ products, users, sales }));

      if (canDrawer) {
        loadDrawer(request, outlet.id)
          .then((d) => {
            if (!active) return;
            setSessionOff(!d.required);
            // Several drawers and none picked: no figure to show yet; Kas Laci asks which.
            const s = d.session;
            setDrawer(d.needsDrawer ? null : {
              open: !!s,
              expectedCash: s?.expected_cash_live != null ? Number(s.expected_cash_live) : null,
              openingCash: Number(s?.opening_cash ?? 0),
              cashIn: Number(s?.total_cash_in ?? 0),
              cashOut: Number(s?.total_cash_out ?? 0),
            });
          })
          .catch(() => {});
      } else {
        setDrawer(null);
      }

      return () => {
        active = false;
      };
    }, [outlet?.id, canDashboard, canDrawer, reloadTick]),
  );

  if (!session || !outlet) return null;

  const firstName = session.userName.trim().split(/\s+/)[0] || session.userName;
  const low = today?.lowStock ?? 0;

  const openQr = () =>
    request<{ name: string; guest_session_secret?: string | null }>(`/outlets/${outlet.id}`)
      .then(setQr)
      .catch((e) => showAlert({ title: 'Gagal memuat QR', message: e instanceof Error ? e.message : String(e), tone: 'warn' }));

  const groups: { title: string; items: Tile[] }[] = [
    {
      title: 'Katalog & Stok',
      items: [
        { show: can(PRODUCT_READ), label: 'Produk', icon: 'box', tint: TINT.brand.fg, bg: TINT.brand.bg, route: '/products' },
        { show: can(CATEGORY_READ), label: 'Kategori', icon: 'tags', tint: TINT.purple.fg, bg: TINT.purple.bg, route: '/categories' },
        { show: can(STOCK_READ), label: 'Stok', icon: 'warehouse', tint: TINT.green.fg, bg: TINT.green.bg, route: '/stock' },
        { show: can(PRODUCT_CREATE), label: 'Impor', icon: 'fileExport', tint: TINT.blue.fg, bg: TINT.blue.bg, route: '/products/import' },
      ],
    },
    {
      title: 'Keuangan',
      items: [
        { show: can(WALLET_READ), label: 'Kas & Rekening', truncate: true, icon: 'wallet', tint: TINT.green.fg, bg: TINT.green.bg, route: '/wallets' },
        { show: can(PURCHASE_READ), label: 'Pembelian', icon: 'shoppingBag', tint: TINT.amber.fg, bg: TINT.amber.bg, route: '/purchases' },
        { show: can(CUSTOMER_READ), label: 'Pelanggan', icon: 'users', tint: TINT.blue.fg, bg: TINT.blue.bg, route: '/customers' },
      ],
    },
    {
      title: 'Laporan',
      items: [
        { show: can(REPORT_READ), label: 'Penjualan', icon: 'chartLine', tint: TINT.purple.fg, bg: TINT.purple.bg, route: '/reports/sales' },
        { show: can(REPORT_READ), label: 'Per Outlet', icon: 'chartBar', tint: TINT.green.fg, bg: TINT.green.bg, route: '/reports/outlets' },
        { show: canDrawer, label: 'Kasir Harian', icon: 'clock', tint: TINT.amber.fg, bg: TINT.amber.bg, route: '/reports/cash-daily' },
        { show: can(WALLET_READ), label: 'Arus Kas', icon: 'transfer', tint: TINT.brand.fg, bg: TINT.brand.bg, route: '/reports/cash-flow' },
        { show: can(PURCHASE_READ), label: 'Belanja', icon: 'shoppingBag', tint: TINT.slate.fg, bg: TINT.slate.bg, route: '/reports/purchases' },
        { show: can(REPORT_EXPORT), label: 'Export', icon: 'download', tint: TINT.blue.fg, bg: TINT.blue.bg, route: '/reports/exports' },
      ],
    },
    {
      title: 'Pengaturan',
      items: [
        { show: can(MERCHANT_READ), label: 'Merchant', icon: 'shop', tint: TINT.purple.fg, bg: TINT.purple.bg, route: '/merchant' },
        { show: can(OUTLET_READ), label: 'Outlet', icon: 'sitemap', tint: TINT.green.fg, bg: TINT.green.bg, route: '/outlet' },
        { show: can(USER_READ), label: 'Pengguna', icon: 'users', tint: TINT.blue.fg, bg: TINT.blue.bg, route: '/users' },
        { show: can(OUTLET_READ), label: 'QR Outlet', icon: 'qrcode', tint: TINT.brand.fg, bg: TINT.brand.bg, route: 'qr', onPress: () => openQr() },
        { show: true, label: 'Printer', icon: 'print', tint: TINT.slate.fg, bg: TINT.slate.bg, route: '/printer' },
      ],
    },
  ];

  const steps = [
    {
      done: (counts.products ?? 0) > 0,
      show: can(PRODUCT_CREATE) && counts.products !== undefined,
      title: 'Tambah produk pertama',
      description: 'Isi nama, harga, dan stok awal.',
      route: '/products/new',
    },
    {
      // The signed-in user is the first of the staff.
      done: (counts.users ?? 0) > 1,
      show: can(USER_CREATE) && counts.users !== undefined,
      title: 'Tambah staf',
      description: 'Buat akun kasir dan atur perannya.',
      route: '/users/new',
    },
    {
      done: (counts.sales ?? 0) > 0,
      show: can(SELL) && can(PRODUCT_READ) && counts.sales !== undefined,
      title: 'Buat transaksi pertama',
      description: 'Buka kasir, pilih produk, lalu bayar.',
      route: '/cashier',
    },
  ].filter((s) => s.show);

  return (
    <Screen>
      {/* Greeting & Store Info */}
      <View style={styles.headerRow}>
        <View style={styles.greeting}>
          <Text style={styles.greetSub}>{greeting(new Date().getHours())},</Text>
          <Text style={styles.greetName} numberOfLines={1}>{firstName}</Text>
        </View>
        {/* As on the web: opens the outlet when the role may read it. */}
        <Pressable
          accessibilityRole={can(OUTLET_READ) ? 'button' : undefined}
          accessibilityHint={can(OUTLET_READ) ? 'Buka detail outlet' : undefined}
          disabled={!can(OUTLET_READ)}
          hitSlop={8}
          onPress={() => router.push(`/outlet/${outlet.id}`)}
          style={({ pressed }) => [styles.storeInfo, pressed && { opacity: 0.7 }]}
        >
          <View style={styles.storeText}>
            <Text style={styles.storeMerchant} numberOfLines={1}>{session.merchantName}</Text>
            <View style={styles.storeBottom}>
              <View style={styles.liveDot} />
              <Text style={styles.storeOutlet} numberOfLines={1}>{outlet.name}</Text>
            </View>
          </View>
          <View style={styles.storeCircle}>
            <Icon name="shop" size={16} color={colors.primary600} />
          </View>
        </Pressable>
      </View>

      {/* Hero Summary Card */}
      {canDashboard ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Buka Dashboard"
          onPress={() => router.push('/dashboard')}
          style={({ pressed }) => [styles.hero, pressed && { opacity: 0.94 }]}
        >
          <View style={[styles.ring, { width: 150, height: 150, top: -60, right: -35 }]} />
          <View style={[styles.ring, { width: 96, height: 96, bottom: -48, right: 64 }]} />
          <View style={common.between}>
            <Text style={styles.heroLabel}>Penjualan hari ini</Text>
            <View style={[styles.pill, styles.glass]}>
              <Text style={styles.pillText}>Dashboard</Text>
              <Icon name="chevronRight" size={10} color={colors.white} />
            </View>
          </View>
          <Text adjustsFontSizeToFit numberOfLines={1} style={styles.heroValue}>
            {today ? rupiah(today.sales) : 'Rp—'}
          </Text>
          <View style={styles.pills}>
            <View style={[styles.pill, styles.glass]}>
              <Icon name="cart" size={12} color={colors.white} />
              <Text style={styles.pillText}>{today ? today.transactions : '—'} transaksi</Text>
            </View>
            {low > 0 && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${low} stok menipis, buka daftarnya`}
                hitSlop={8}
                onPress={(e) => {
                  e.stopPropagation();
                  router.push('/stock?low=1');
                }}
                style={[styles.pill, styles.lowPill]}
              >
                <Icon name="warning" size={12} color={tags.danger.fg} />
                <Text style={[styles.pillText, { color: tags.danger.fg }]}>{low} stok menipis</Text>
                <Icon name="chevronRight" size={10} color={tags.danger.fg} />
              </Pressable>
            )}
          </View>
        </Pressable>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.navigate('/cashier')}
          style={({ pressed }) => [styles.hero, pressed && { opacity: 0.94 }]}
        >
          <View style={[styles.ring, { width: 140, height: 140, top: -55, right: -30 }]} />
          <Text style={styles.heroLabel}>Siap berjualan?</Text>
          <Text style={styles.heroTitle}>Mulai Kasir Sekarang</Text>
          <View style={[styles.pill, styles.glass, { alignSelf: 'flex-start', marginTop: 4 }]}>
            <Icon name="desktop" size={12} color={colors.white} />
            <Text style={styles.pillText}>Mulai Transaksi</Text>
            <Icon name="chevronRight" size={10} color={colors.white} />
          </View>
        </Pressable>
      )}

      {/* Only until every step this role can do is done. */}
      {steps.some((s) => !s.done) && (
        <Card style={styles.groupCard}>
          <Text accessibilityRole="header" style={styles.groupTitle}>Langkah Awal</Text>
          {steps.map((step, i) => (
            <Pressable
              key={step.title}
              accessibilityRole="button"
              onPress={() => (step.route === '/cashier' ? router.navigate('/cashier') : router.push(step.route as never))}
              style={({ pressed }) => [
                styles.stepRow,
                i > 0 && styles.stepDivider,
                pressed && { opacity: 0.7 },
              ]}
            >
              <View style={[styles.stepNum, step.done && styles.stepDone]}>
                {step.done ? (
                  <Icon name="check" size={13} color={tags.success.fg} />
                ) : (
                  <Text style={styles.stepNumText}>{i + 1}</Text>
                )}
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[common.productName, step.done && { color: colors.muted }]}>{step.title}</Text>
                <Text style={common.muted}>{step.description}</Text>
              </View>
              <Icon name="chevronRight" size={12} color={colors.faint} />
            </Pressable>
          ))}
        </Card>
      )}
      {/* Compact Kas Laci Banner */}
      {canDrawer && !sessionOff && (() => {
        // Amber while the cashier is closed (it needs action), calm otherwise.
        const tone = drawer?.open === false ? DRAWER.closed : DRAWER.open;
        return (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Buka Kas Laci"
          onPress={() => {
            if (drawer?.open === false) {
              if (canOpenDrawer) setOpenSheet(true);
              else router.push('/cash-session');
            } else {
              router.push('/cash-session/cash');
            }
          }}
          style={({ pressed }) => [styles.drawerBanner, { backgroundColor: tone.bg, borderColor: tone.border }, pressed && { opacity: 0.85 }]}
        >
          <View style={[styles.drawerIcon, { backgroundColor: tone.iconBg }]}>
            <Icon name="wallet" size={18} color={tone.fg} />
          </View>
          <View style={styles.drawerBody}>
            <Text style={styles.drawerLabel}>Kas Laci</Text>
            <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.drawerValue, drawer?.open === false && { color: tone.fg }]}>
              {!drawer
                ? 'Rp—'
                : !drawer.open
                  ? 'Kasir Belum Dibuka'
                  : drawer.expectedCash != null
                    ? rupiah(drawer.expectedCash)
                    : 'Kasir Sedang Buka'}
            </Text>
            {drawer?.open && (
              <Text style={styles.drawerSub} numberOfLines={1}>
                +{rupiah(drawer.cashIn)} masuk · −{rupiah(drawer.cashOut)} keluar
              </Text>
            )}
          </View>
          <View style={[styles.pill, { backgroundColor: tone.fg }]}>
            <Text style={styles.pillText}>{drawer?.open === false ? 'Buka' : 'Kelola'}</Text>
            <Icon name="chevronRight" size={10} color={colors.white} />
          </View>
        </Pressable>
        );
      })()}

      <DueCard />

      {/* Quick Actions */}
      {(() => {
        const showCashier = canDashboard && can(SELL) && can(PRODUCT_READ);
        const showAddProduct = can(PRODUCT_CREATE);
        const showDrawer = !showAddProduct && canDrawer;
        if (!showCashier && !showAddProduct && !showDrawer) return null;
        return (
          <View style={styles.quickRow}>
            {showCashier && (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.navigate('/cashier')}
                style={({ pressed }) => [styles.quickCard, styles.quickPrimaryCard, pressed && styles.quickPressed]}
              >
                <View style={[styles.quickIcon, { backgroundColor: colors.primary }]}>
                  <Icon name="desktop" size={18} color={colors.white} />
                </View>
                <View style={{ flex: 1, gap: 1 }}>
                  <Text style={styles.quickTitle} numberOfLines={1}>Kasir POS</Text>
                  <Text style={styles.quickSub} numberOfLines={1}>Mulai transaksi</Text>
                </View>
              </Pressable>
            )}
            {showAddProduct ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/products/new')}
                style={({ pressed }) => [styles.quickCard, pressed && styles.quickPressed]}
              >
                <View style={[styles.quickIcon, { backgroundColor: TINT.green.bg }]}>
                  <Icon name="plus" size={16} color={TINT.green.fg} />
                </View>
                <View style={{ flex: 1, gap: 1 }}>
                  <Text style={styles.quickTitle} numberOfLines={1}>Tambah Produk</Text>
                  <Text style={styles.quickSub} numberOfLines={1}>Input item baru</Text>
                </View>
              </Pressable>
            ) : showDrawer ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/cash-session')}
                style={({ pressed }) => [styles.quickCard, pressed && styles.quickPressed]}
              >
                <View style={[styles.quickIcon, { backgroundColor: TINT.amber.bg }]}>
                  <Icon name="clock" size={17} color={TINT.amber.fg} />
                </View>
                <View style={{ flex: 1, gap: 1 }}>
                  <Text style={styles.quickTitle} numberOfLines={1}>Buka/Tutup Kasir</Text>
                  <Text style={styles.quickSub} numberOfLines={1}>Kelola kas aktif</Text>
                </View>
              </Pressable>
            ) : null}
          </View>
        );
      })()}

      <CashiersCard />

      {/* Grouped Icon-Grid Menu */}
      {groups.map((group) => {
        const items = group.items.filter((m) => m.show);
        if (!items.length) return null;
        return (
          <Card key={group.title} style={styles.groupCard}>
            <Text accessibilityRole="header" style={styles.groupTitle}>{group.title}</Text>
            <View style={styles.grid}>
              {items.map((item) => (
                <Pressable
                  key={item.route}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  onPress={item.onPress ?? (() => router.push(item.route as never))}
                  style={({ pressed }) => [styles.tile, pressed && { opacity: 0.7 }]}
                >
                  <View style={[styles.tileIcon, { backgroundColor: item.bg }]}>
                    <Icon name={item.icon} size={20} color={item.tint} />
                  </View>
                  <Text numberOfLines={item.truncate ? 1 : 2} style={styles.tileLabel}>{item.label}</Text>
                </Pressable>
              ))}
            </View>
          </Card>
        );
      })}

      {qr && (
        <QrSheet
          outletId={outlet.id}
          outletName={qr.name}
          guestSessionSecret={qr.guest_session_secret}
          onClose={() => setQr(null)}
        />
      )}

      {openSheet && (
        <OpenSessionSheet
          onClose={() => setOpenSheet(false)}
          onDone={() => {
            setOpenSheet(false);
            setReloadTick((n) => n + 1);
          }}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 2 },
  greeting: { flex: 1, gap: 1 },
  greetSub: { fontSize: font.caption, color: colors.muted },
  greetName: { fontSize: 22, fontWeight: '800', color: colors.text },
  storeInfo: { maxWidth: '54%', flexDirection: 'row', alignItems: 'center', gap: 10 },
  storeText: { flexShrink: 1, alignItems: 'flex-end', gap: 2 },
  storeMerchant: { fontSize: font.caption, fontWeight: '700', color: colors.text },
  storeBottom: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  liveDot: { width: 6, height: 6, borderRadius: radius.full, backgroundColor: colors.success },
  storeOutlet: { fontSize: 11, color: colors.muted, flexShrink: 1 },
  storeCircle: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    backgroundColor: colors.primary50,
    alignItems: 'center',
    justifyContent: 'center',
  },

  hero: {
    backgroundColor: colors.primary,
    borderRadius: 20,
    padding: 18,
    gap: 6,
    overflow: 'hidden',
    shadowColor: colors.primary,
    shadowOpacity: 0.1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  drawerBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  drawerIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerBody: { flex: 1, gap: 1 },
  drawerLabel: { fontSize: 11, fontWeight: '600', color: colors.muted },
  drawerValue: { fontSize: font.lead, fontWeight: '800', color: colors.text },
  drawerSub: { fontSize: 11, color: colors.muted },
  ring: { position: 'absolute', borderRadius: radius.full, backgroundColor: 'rgba(255,255,255,0.14)' },
  heroLabel: { fontSize: font.label, fontWeight: '600', color: 'rgba(255,255,255,0.92)' },
  heroTitle: { fontSize: 22, fontWeight: '800', color: colors.white },
  heroValue: { fontSize: 32, fontWeight: '800', color: colors.white, letterSpacing: -0.5 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5, paddingHorizontal: 10, borderRadius: radius.full },
  glass: { backgroundColor: 'rgba(255,255,255,0.2)' },
  lowPill: { backgroundColor: colors.white },
  pillText: { fontSize: font.caption, fontWeight: '600', color: colors.white },

  quickRow: { flexDirection: 'row', gap: 10 },
  quickCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 13,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.divider,
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  quickPrimaryCard: {
    borderColor: colors.primary50,
    backgroundColor: colors.primary25,
  },
  quickPressed: { opacity: 0.88, transform: [{ scale: 0.98 }] },
  quickIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickTitle: { fontSize: font.label, fontWeight: '700', color: colors.text },
  quickSub: { fontSize: 11, color: colors.muted },

  groupCard: { paddingVertical: 16, paddingHorizontal: 14, gap: 12 },
  groupTitle: { fontSize: font.label, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 },
  tile: { width: '25%', alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  tileIcon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tileLabel: { fontSize: font.caption, fontWeight: '600', color: colors.text, textAlign: 'center' },

  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  stepDivider: { borderTopWidth: 1, borderColor: colors.divider, paddingTop: 12 },
  stepNum: {
    width: 30,
    height: 30,
    borderRadius: radius.full,
    backgroundColor: colors.primary50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDone: { backgroundColor: tags.success.bg },
  stepNumText: { fontSize: font.label, fontWeight: '700', color: colors.primary },
});
