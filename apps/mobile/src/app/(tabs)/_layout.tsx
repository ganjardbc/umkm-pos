import { router, Tabs } from 'expo-router';
import { useEffect } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../../Icon';
import { useAuth } from '../../lib/auth';
import { colors, font } from '../../theme';
import { styles } from '../../ui';

export default function TabsLayout() {
  const { session, outlet, request } = useAuth();
  const insets = useSafeAreaInsets();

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
        headerShadowVisible: false,
        // Height includes the status bar; the extra over the default 44 is the top and bottom breathing room.
        headerStyle: [styles.header, { height: insets.top + 64 }],
        headerRight: () => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${session.merchantName}, outlet ${outlet.name}. Ganti outlet`}
            disabled={!many}
            onPress={() => router.push('/outlets')}
            hitSlop={6}
            style={({ pressed }) => [styles.switcher, pressed && { backgroundColor: colors.primary50 }]}
          >
            <View style={styles.switcherAvatar}>
              <Text style={styles.switcherInitial}>{outlet.name.charAt(0).toUpperCase()}</Text>
            </View>
            <Text numberOfLines={1} style={[styles.switcherName, { flexShrink: 1 }]}>{outlet.name}</Text>
            {many && <Icon name="chevronDown" size={10} color={colors.muted} />}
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
