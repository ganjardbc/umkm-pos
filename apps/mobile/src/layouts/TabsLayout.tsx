import { router, Tabs } from 'expo-router';
import { useEffect } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../components/Icon';
import { useAuth } from '../helpers/auth';
import { colors } from '../styles/theme';
import { common } from '../styles/common';
import { READ as NOTIFICATION_READ } from '../modules/notification/services/rbac';
import { useNotifications } from '../modules/notification/stores/notification-context';
import { SHIFT_READ } from '../modules/shift/services/rbac';
import { REPORT_READ } from '../modules/dashboard/services/rbac';
import { READ } from '../modules/transaction/services/rbac';

export default function TabsLayout() {
  const { session, outlet, request, takeFreshLogin } = useAuth();
  const insets = useSafeAreaInsets();
  const { unread } = useNotifications();

  // Catches an expired or deactivated session at launch: request() signs out on 401.
  useEffect(() => {
    request('/auth/profile').catch(() => {});
  }, []);

  // A sign-in lands on the landing page, as on the web. A parent effect runs after the dashboard's own redirect, so this wins.
  useEffect(() => {
    if (takeFreshLogin()) router.navigate('/landing');
  }, []);

  if (!session || !outlet) return null;
  const many = session.outlets.length > 1;

  const icon = (name: 'dashboard' | 'desktop' | 'list' | 'clock' | 'ellipsis') =>
    ({ color }: { color: React.ComponentProps<typeof Icon>['color'] }) => <Icon name={name} color={color} size={18} />;

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.faint,
        tabBarLabelStyle: { fontSize: 10 },
        // 8 of space above the icons on top of the default 49; a set height has to include the bottom inset.
        tabBarStyle: { paddingTop: 8, paddingHorizontal: 12, height: 57 + insets.bottom },
        headerTitle: '',
        headerLeft: () => (
          <Pressable accessibilityRole="button" accessibilityLabel="Halaman utama insell.id" onPress={() => router.navigate('/landing')}>
            <Image resizeMode="contain" source={require('../../assets/insell-logo.png')} style={common.headerLogo} />
          </Pressable>
        ),
        headerShadowVisible: false,
        // Height includes the status bar; the extra over the default 44 is the top and bottom breathing room.
        headerStyle: [common.header, { height: insets.top + 54 }],
        headerRight: () => (
          <View style={common.headerActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${session.merchantName}, outlet ${outlet.name}. Ganti outlet`}
              disabled={!many}
              onPress={() => router.push('/outlets')}
              hitSlop={6}
              style={({ pressed }) => [common.switcher, pressed && { backgroundColor: colors.primary50 }]}
            >
              <View style={common.switcherAvatar}>
                <Text style={common.switcherInitial}>{outlet.name.charAt(0).toUpperCase()}</Text>
              </View>
              <Text numberOfLines={1} style={[common.switcherName, { flexShrink: 1 }]}>{outlet.name}</Text>
              {many && <Icon name="chevronDown" size={10} color={colors.muted} />}
            </Pressable>
            {outlet.permissions.includes(NOTIFICATION_READ) && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={unread ? `Notifikasi, ${unread} belum dibaca` : 'Notifikasi'}
                onPress={() => router.push('/notifications')}
                hitSlop={12}
              >
                <Icon name="bell" color={colors.muted} />
                {unread > 0 && (
                  <View style={common.badge}>
                    <Text style={common.badgeText}>{unread > 9 ? '9+' : unread}</Text>
                  </View>
                )}
              </Pressable>
            )}
          </View>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashbord',
          tabBarIcon: icon('dashboard'),
          href: outlet.permissions.includes(REPORT_READ) ? undefined : null,
        }}
      />
      <Tabs.Screen name="cashier" options={{ title: 'Kasir', tabBarIcon: icon('desktop') }} />
      <Tabs.Screen
        name="transactions"
        options={{
          title: 'Transaksi',
          tabBarIcon: icon('list'),
          href: outlet.permissions.includes(READ) ? undefined : null,
        }}
      />
      <Tabs.Screen
        name="shift"
        options={{
          title: 'Shift',
          tabBarIcon: icon('clock'),
          href: outlet.permissions.includes(SHIFT_READ) ? undefined : null,
        }}
      />
      {/* Landing: reached from the logo only. */}
      <Tabs.Screen name="landing" options={{ href: null }} />
      <Tabs.Screen name="menu" options={{ title: 'Lainnya', tabBarIcon: icon('ellipsis') }} />
    </Tabs>
  );
}
