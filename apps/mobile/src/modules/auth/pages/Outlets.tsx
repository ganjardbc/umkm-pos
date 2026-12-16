import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '../../../components/Button';
import { ChoiceMark } from '../../../components/ChoiceMark';
import { useAuth } from '../../../helpers/auth';
import { common } from '../../../styles/common';
import { colors } from '../../../styles/theme';

/** Looks like the product option sheet: pick one, then confirm. */
export default function Outlets() {
  const { session, outlet, selectOutlet } = useAuth();
  const insets = useSafeAreaInsets();
  const [chosen, setChosen] = useState(outlet?.id);
  const picked = useRef('');
  // Back to whichever tab opened the switcher.
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  // Navigate only once the choice is committed: until then the guard on '/' is still closed.
  useEffect(() => {
    if (picked.current && outlet?.id === picked.current) leave();
  }, [outlet?.id]);

  const confirm = async () => {
    if (!chosen) return;
    // Re-picking the active outlet changes nothing for the effect to react to.
    if (chosen === outlet?.id) return leave();
    picked.current = chosen;
    await selectOutlet(chosen);
  };

  return (
    <ScrollView
      style={{ backgroundColor: colors.white }}
      // Android shows a modal full screen, under the status bar; the iOS sheet already sits below it.
      contentContainerStyle={[common.screen, { flex: 0 }, Platform.OS === 'android' && { paddingTop: insets.top + 24 }]}
    >
      <Text accessibilityRole="header" style={common.title}>Pilih Outlet</Text>
      <Text style={common.muted}>{session?.merchantName} · {session?.outlets.length} outlet</Text>
      <View style={{ gap: 4 }}>
        {session?.outlets.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: item.id === chosen }}
            onPress={() => setChosen(item.id)}
            style={[common.between, { minHeight: 44 }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={common.message}>{item.name}</Text>
              <Text style={[common.muted, { textTransform: 'capitalize' }]}>{item.role}</Text>
            </View>
            <ChoiceMark on={item.id === chosen} />
          </Pressable>
        ))}
      </View>
      <Button title="Pakai Outlet Ini" disabled={!chosen} onPress={confirm} />
      {/* Not router.canGoBack(): read during render it is not reactive, so the button came and went. */}
      {!!outlet && <Button title="Batal" variant="text" onPress={leave} />}
    </ScrollView>
  );
}
