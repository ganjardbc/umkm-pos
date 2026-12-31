import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '../../../components/Avatar';
import { Button } from '../../../components/Button';
import { Icon } from '../../../components/Icon';
import { useAuth } from '../../../helpers/auth';
import { colors, font, radius } from '../../../styles/theme';

/** Outlet switcher modal route — matches PickerModal's sticky header, card rows, and sticky footer. */
export default function Outlets() {
  const { session, outlet, selectOutlet } = useAuth();
  const insets = useSafeAreaInsets();
  const [chosen, setChosen] = useState(outlet?.id);
  const picked = useRef('');
  // Closing without a change goes back to whichever tab opened the switcher.
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  // Navigate only once the choice is committed: until then the guard on '/' is still closed.
  useEffect(() => {
    // A different outlet starts over at home: the page behind may show the old outlet's records.
    if (picked.current && outlet?.id === picked.current) router.dismissTo('/');
  }, [outlet?.id]);

  const confirm = async () => {
    if (!chosen) return;
    // Re-picking the active outlet changes nothing for the effect to react to.
    if (chosen === outlet?.id) return leave();
    picked.current = chosen;
    await selectOutlet(chosen);
  };

  const count = session?.outlets.length ?? 0;

  return (
    <View style={styles.root}>
      {/* Sticky Header */}
      <View style={[styles.topBar, Platform.OS === 'android' && { paddingTop: insets.top + 16 }]}>
        <View style={styles.titleWrap}>
          <Text accessibilityRole="header" style={styles.title}>Pilih Outlet</Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {session?.merchantName} · {count} outlet
          </Text>
        </View>
        {!!outlet && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tutup"
            hitSlop={10}
            onPress={leave}
            style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.7 }]}
          >
            <Icon name="times" size={14} color={colors.muted} />
          </Pressable>
        )}
      </View>

      {/* Scrollable Outlet Cards */}
      <ScrollView style={styles.scroll} contentContainerStyle={styles.listContent}>
        {session?.outlets.map((item) => {
          const active = item.id === chosen;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              onPress={() => setChosen(item.id)}
              style={({ pressed }) => [
                styles.itemCard,
                active && styles.itemCardActive,
                pressed && !active && styles.itemCardPressed,
              ]}
            >
              <Avatar name={item.name} size={40} />
              <View style={styles.itemBody}>
                <Text style={[styles.itemLabel, active && styles.itemLabelActive]} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={styles.itemHint} numberOfLines={1}>
                  {item.role}
                </Text>
              </View>
              <View style={[styles.checkRing, active && styles.checkRingActive]}>
                {active && <Icon name="check" size={11} color={colors.white} />}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Sticky Footer */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        {!!outlet && (
          <Button title="Batal" variant="secondary" onPress={leave} style={styles.flexBtn} />
        )}
        <Button
          title={outlet ? 'Pilih' : 'Lanjutkan'}
          disabled={!chosen}
          onPress={confirm}
          style={styles.flexBtn}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.appBg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 12,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  titleWrap: { flex: 1, gap: 2 },
  title: { fontSize: font.title, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: font.caption, color: colors.muted },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    backgroundColor: colors.imageBg,
    alignItems: 'center',
    justifyContent: 'center',
  },

  scroll: { flex: 1 },
  listContent: { padding: 16, gap: 8 },

  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.xl,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  itemCardActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary25,
  },
  itemCardPressed: { backgroundColor: colors.imageBg },
  itemBody: { flex: 1, gap: 2 },
  itemLabel: { fontSize: font.body, fontWeight: '600', color: colors.text },
  itemLabelActive: { color: colors.primary, fontWeight: '700' },
  itemHint: { fontSize: font.caption, color: colors.muted, textTransform: 'capitalize' },

  checkRing: {
    width: 22,
    height: 22,
    borderRadius: radius.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkRingActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },

  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  flexBtn: { flex: 1 },
});
