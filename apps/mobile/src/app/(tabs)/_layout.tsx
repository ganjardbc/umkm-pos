import { router, Tabs } from 'expo-router';
import { useEffect } from 'react';
import { Image, Pressable, Text, View } from 'react-native';

import { Icon } from '../../Icon';
import { useAuth } from '../../lib/auth';
import { colors, font } from '../../theme';
import { styles } from '../../ui';

export default function TabsLayout() {
  const { session, outlet, request } = useAuth();

  // Catches an expired or deactivated session at launch: request() signs out on 401.
  useEffect(() => {
    request('/auth/profile').catch(() => {});
  }, []);

  if (!session || !outlet) return null;
  const many = session.outlets.length > 1;

  const icon = (name: 'dashboard' | 'desktop' | 'list' | 'ellipsis') =>
    ({ color }: { color: React.ComponentProps<typeof Icon>['color'] }) => <Icon name={name} color={color} />;

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.faint,
        tabBarLabelStyle: { fontSize: font.caption },
        headerTitle: '',
        headerLeft: () => (
          <Pressable accessibilityRole="button" accessibilityLabel="Halaman utama insell.id" onPress={() => router.navigate('/landing')}>
            <Image resizeMode="contain" source={require('../../../assets/insell-logo.png')} style={styles.headerLogo} />
          </Pressable>
        ),
        headerRight: () => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${session.merchantName}, outlet ${outlet.name}. Ganti outlet`}
            disabled={!many}
            onPress={() => router.push('/outlets')}
            style={styles.switcher}
          >
            <View style={{ alignItems: 'flex-end', flexShrink: 1 }}>
              <Text numberOfLines={1} style={styles.switcherName}>{session.merchantName}</Text>
              <Text numberOfLines={1} style={styles.muted}>{outlet.name}</Text>
            </View>
            {many && <Icon name="chevronDown" size={12} color={colors.faint} />}
          </Pressable>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: icon('dashboard'),
          href: outlet.permissions.includes('report.read') ? undefined : null,
        }}
      />
      <Tabs.Screen name="cashier" options={{ title: 'Kasir', tabBarIcon: icon('desktop') }} />
      <Tabs.Screen
        name="transactions"
        options={{
          title: 'Transaksi',
          tabBarIcon: icon('list'),
          href: outlet.permissions.includes('transaction.read') ? undefined : null,
        }}
      />
      {/* Landing: reached from the logo only. */}
      <Tabs.Screen name="landing" options={{ href: null }} />
      <Tabs.Screen name="menu" options={{ title: 'Lainnya', tabBarIcon: icon('ellipsis') }} />
    </Tabs>
  );
}
