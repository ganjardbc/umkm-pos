import { router, Tabs } from 'expo-router';
import { useEffect } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { Icon } from '../components/Icon';
import { useAuth } from '../helpers/auth';
import { colors } from '../styles/theme';
import { common } from '../styles/common';
import { READ as NOTIFICATION_READ } from '../modules/notification/services/rbac';
import { useNotifications } from '../modules/notification/stores/notification-context';
import { SHIFT_READ } from '../modules/shift/services/rbac';
import { READ } from '../modules/transaction/services/rbac';

export default function TabsLayout() {
  const { session, outlet, request, refreshOutlets } = useAuth();
  const insets = useSafeAreaInsets();
  const { unread } = useNotifications();

  // Catches an expired or deactivated session at launch: request() signs out on 401.
  useEffect(() => {
    request('/auth/profile').catch(() => {});
    // Offline or refused: keep what the login saved.
    refreshOutlets().catch(() => {});
  }, []);

  if (!session || !outlet) return null;
  const many = session.outlets.length > 1;

  const icon = (name: 'desktop' | 'list' | 'clock' | 'user') =>
    ({ color }: { color: React.ComponentProps<typeof Icon>['color'] }) => <Icon name={name} color={color} size={18} />;

  const homeIcon = ({ color, focused }: { color: React.ComponentProps<typeof Icon>['color']; focused: boolean }) => {
    const tint = typeof color === 'string' ? color : colors.faint;
    return (
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
        <Path
          d="M3 10.5L12 3l9 7.5V19.5a2 2 0 0 1-2 2h-4.5v-5.5a1.5 1.5 0 0 0-1.5-1.5h-2a1.5 1.5 0 0 0-1.5 1.5v5.5H5a2 2 0 0 1-2-2V10.5Z"
          fill={focused ? tint : 'none'}
          stroke={tint}
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  };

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
          <Pressable accessibilityRole="button" accessibilityLabel="Halaman utama insell.id" onPress={() => router.navigate('/')}>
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
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: homeIcon }} />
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
      <Tabs.Screen name="menu" options={{ title: 'Akun', tabBarIcon: icon('user') }} />
    </Tabs>
  );
}
