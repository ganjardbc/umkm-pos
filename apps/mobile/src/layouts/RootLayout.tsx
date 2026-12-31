import Constants from 'expo-constants';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { HeaderBackButton } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';

import { DialogHost } from '../components/ConfirmDialog';
import { Loading } from '../components/Loading';
import { api } from '../services/api';
import { AuthProvider, useAuth } from '../helpers/auth';
import { NotificationProvider } from '../modules/notification/stores/notification-context';
import { CartProvider } from '../modules/cashier/stores/cart-context';
import { isOlder } from '../helpers/session';
import { colors } from '../styles/theme';
import { common } from '../styles/common';

export default function RootLayout() {
  const [outdated, setOutdated] = useState(false);
  // Icons only: if loading fails the tabs still have their labels.
  useFonts({ primeicons: require('../../assets/fonts/primeicons.ttf') });

  useEffect(() => {
    // If the check itself fails, let the cashier work; the next launch checks again.
    api<{ min_version: string }>('/app/mobile-config')
      .then(({ min_version }) =>
        setOutdated(isOlder(Constants.expoConfig?.version ?? '0', min_version)),
      )
      .catch(() => {});
  }, []);

  if (outdated) {
    return (
      <View style={[common.screen, common.center]}>
        <Text accessibilityRole="header" style={common.title}>Perbarui aplikasi</Text>
        <Text style={common.message}>Versi ini sudah tidak didukung. Pasang versi terbaru untuk melanjutkan.</Text>
      </View>
    );
  }

  return (
    <AuthProvider>
      <CartProvider>
        <NotificationProvider>
          <Screens />
        </NotificationProvider>
      </CartProvider>
      <DialogHost />
      <StatusBar style="dark" />
    </AuthProvider>
  );
}

// iOS 26 draws the native back button in a glass capsule; older iOS already has the plain one we want.
const glass = Platform.OS === 'ios' && parseInt(Platform.Version, 10) >= 26;

function Screens() {
  const { ready, session, outlet } = useAuth();
  if (!ready) return <Loading style={[common.screen, common.center]} />;

  // Order matters: when a guard closes, the first screen still allowed is shown.
  return (
    <Stack
      screenOptions={({ navigation }) => ({
        headerTitle: '',
        headerBackTitle: 'Kembali',
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.appBg },
        headerTintColor: colors.primary,
        unstable_headerLeftItems: glass
          ? ({ canGoBack, tintColor }) =>
              canGoBack
                ? [{ type: 'custom', hidesSharedBackground: true, element: <HeaderBackButton label="Kembali" tintColor={tintColor} onPress={navigation.goBack} /> }]
                : []
          : undefined,
      })}
    >
      <Stack.Protected guard={!!outlet}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Kembali' }} />
        <Stack.Screen name="cart" options={{ title: 'Keranjang' }} />
        <Stack.Screen name="payment" options={{ title: 'Pembayaran' }} />
        <Stack.Screen name="receipt" options={{ title: 'Struk' }} />
        <Stack.Screen name="transaction/[id]" options={{ title: 'Detail' }} />
        <Stack.Screen name="notifications" options={{ title: 'Notifikasi' }} />
        <Stack.Screen name="customers/index" options={{ title: 'Pelanggan' }} />
        <Stack.Screen name="customers/[id]" options={{ title: 'Detail' }} />
        <Stack.Screen name="products/index" options={{ title: 'Produk' }} />
        <Stack.Screen name="products/[id]" options={{ title: 'Detail' }} />
        <Stack.Screen name="products/new" options={{ title: 'Produk' }} />
        <Stack.Screen name="products/import" options={{ title: 'Impor' }} />
        <Stack.Screen name="products/edit/[id]" options={{ title: 'Ubah' }} />
        <Stack.Screen name="categories/index" options={{ title: 'Kategori' }} />
        <Stack.Screen name="stock/index" options={{ title: 'Stok' }} />
        <Stack.Screen name="stock/opname" options={{ title: 'Opname' }} />
        <Stack.Screen name="wallets/index" options={{ title: 'Kas' }} />
        <Stack.Screen name="wallets/[id]" options={{ title: 'Detail' }} />
        <Stack.Screen name="wallets/manage" options={{ title: 'Kelola' }} />
        <Stack.Screen name="wallets/categories" options={{ title: 'Kategori' }} />
        <Stack.Screen name="purchases/index" options={{ title: 'Pembelian' }} />
        <Stack.Screen name="purchases/new" options={{ title: 'Catat' }} />
        <Stack.Screen name="purchases/[id]" options={{ title: 'Detail' }} />
        <Stack.Screen name="purchases/suppliers" options={{ title: 'Supplier' }} />
        <Stack.Screen name="reports/cash-flow" options={{ title: 'Arus Kas' }} />
        <Stack.Screen name="reports/purchases" options={{ title: 'Pembelian' }} />
        <Stack.Screen name="dashboard" options={{ title: 'Dashboard' }} />
        <Stack.Screen name="reports/sales" options={{ title: 'Penjualan' }} />
        <Stack.Screen name="reports/outlets" options={{ title: 'Outlet' }} />
        <Stack.Screen name="reports/cash-daily" options={{ title: 'Kasir Harian' }} />
        <Stack.Screen name="reports/exports" options={{ title: 'Export' }} />
        <Stack.Screen name="cash-session/index" options={{ title: 'Kasir' }} />
        <Stack.Screen name="cash-session/cash" options={{ title: 'Kas Laci' }} />
        <Stack.Screen name="cash-session/history" options={{ title: 'Riwayat' }} />
        <Stack.Screen name="cash-session/[id]" options={{ title: 'Detail' }} />
        <Stack.Screen name="profile/edit" options={{ title: 'Ubah' }} />
        <Stack.Screen name="profile/password" options={{ title: 'Kata Sandi' }} />
        <Stack.Screen name="profile/pin" options={{ title: 'PIN' }} />
        <Stack.Screen name="profile/email" options={{ title: 'Email' }} />
        <Stack.Screen name="profile/deactivate" options={{ title: 'Akun' }} />
        <Stack.Screen name="merchant/index" options={{ title: 'Merchant' }} />
        <Stack.Screen name="merchant/edit" options={{ title: 'Ubah' }} />
        <Stack.Screen name="outlet/index" options={{ title: 'Outlet' }} />
        <Stack.Screen name="outlet/new" options={{ title: 'Outlet' }} />
        <Stack.Screen name="outlet/[id]" options={{ title: 'Detail' }} />
        <Stack.Screen name="outlet/edit/[id]" options={{ title: 'Ubah' }} />
        <Stack.Screen name="users/index" options={{ title: 'Pengguna' }} />
        <Stack.Screen name="users/new" options={{ title: 'Pengguna' }} />
        <Stack.Screen name="users/[id]" options={{ title: 'Detail' }} />
        <Stack.Screen name="users/edit/[id]" options={{ title: 'Ubah' }} />
      </Stack.Protected>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="outlets" options={{ presentation: 'modal', headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="login" options={{ title: 'Masuk', headerShown: false }} />
        <Stack.Screen name="register" options={{ title: 'Daftar', headerShown: false }} />
      </Stack.Protected>
      {/* Open without login so printing can be tested without a reachable API. */}
      <Stack.Screen name="printer" options={{ title: 'Printer' }} />
    </Stack>
  );
}
