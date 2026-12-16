import Constants from 'expo-constants';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { api } from '../lib/api';
import { AuthProvider, useAuth } from '../lib/auth';
import { CartProvider } from '../lib/cart-context';
import { isOlder } from '../lib/session';
import { styles } from '../ui';

export default function RootLayout() {
  const [outdated, setOutdated] = useState(false);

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
      <View style={[styles.screen, styles.center]}>
        <Text accessibilityRole="header" style={styles.title}>Perbarui aplikasi</Text>
        <Text style={styles.message}>Versi ini sudah tidak didukung. Pasang versi terbaru untuk melanjutkan.</Text>
      </View>
    );
  }

  return (
    <AuthProvider>
      <CartProvider>
        <Screens />
      </CartProvider>
      <StatusBar style="dark" />
    </AuthProvider>
  );
}

function Screens() {
  const { ready, session, outlet } = useAuth();
  if (!ready) return <ActivityIndicator style={[styles.screen, styles.center]} />;

  // Order matters: when a guard closes, the first screen still allowed is shown.
  return (
    <Stack>
      <Stack.Protected guard={!!outlet}>
        <Stack.Screen name="index" options={{ title: 'Kasir' }} />
        <Stack.Screen name="cart" options={{ title: 'Keranjang' }} />
        <Stack.Screen name="receipt" options={{ title: 'Struk' }} />
        <Stack.Screen name="menu" options={{ title: 'Menu' }} />
      </Stack.Protected>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="outlets" options={{ title: 'Pilih outlet' }} />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="login" options={{ title: 'Masuk' }} />
      </Stack.Protected>
      {/* Open without login so printing can be tested without a reachable API. */}
      <Stack.Screen name="printer" options={{ title: 'Printer' }} />
    </Stack>
  );
}
