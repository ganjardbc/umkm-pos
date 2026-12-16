import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '../../../components/Icon';
import { useAuth } from '../../../helpers/auth';
import { colors } from '../../../styles/theme';
import { PageTitle } from '../../../components/PageTitle';
import { common } from '../../../styles/common';

export default function Outlets() {
  const { session, outlet, selectOutlet } = useAuth();
  const insets = useSafeAreaInsets();
  const picked = useRef('');
  // Back to whichever tab opened the switcher.
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  // Navigate only once the choice is committed: until then the guard on '/' is still closed.
  useEffect(() => {
    if (picked.current && outlet?.id === picked.current) leave();
  }, [outlet?.id]);

  const choose = async (id: string) => {
    // Re-picking the active outlet changes nothing for the effect to react to.
    if (id === outlet?.id) return leave();
    picked.current = id;
    await selectOutlet(id);
  };

  return (
    <FlatList
      style={common.fill}
      data={session?.outlets}
      keyExtractor={(o) => o.id}
      contentContainerStyle={[common.page, { paddingBottom: Math.max(insets.bottom, 16) }]}
      ListHeaderComponent={
        <View style={{ gap: 4 }}>
          <PageTitle title="Pilih Outlet" />
          <Text style={common.muted}>{session?.merchantName} · {session?.outlets.length} outlet</Text>
        </View>
      }
      renderItem={({ item }) => {
        const current = item.id === outlet?.id;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: current }}
            onPress={() => choose(item.id)}
            style={({ pressed }) => [common.card, common.outletCard, (current || pressed) && common.outletOn]}
          >
            <View style={[common.avatar, current && { backgroundColor: colors.primary }]}>
              <Text style={[common.avatarText, current && { color: colors.white }]}>{item.name.charAt(0).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text numberOfLines={1} style={common.productName}>{item.name}</Text>
              <Text numberOfLines={1} style={[common.muted, { textTransform: 'capitalize' }]}>{item.role}</Text>
            </View>
            {current && <Icon name="check" color={colors.primary} />}
          </Pressable>
        );
      }}
    />
  );
}
