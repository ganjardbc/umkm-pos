import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, font, radius } from '../styles/theme';
import { DialogHost } from './ConfirmDialog';
import { Icon } from './Icon';
import { LoadingOverlay } from './LoadingOverlay';

/** A form or detail sheet on top of the page. While `busy` it cannot be dismissed. */
export function Sheet(props: {
  title: string;
  subtitle?: string;
  busy?: boolean;
  busyLabel?: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();

  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={() => { if (!props.busy) props.onClose(); }}>
      <View style={styles.root}>
        {/* Sticky Header */}
        <View style={styles.topBar}>
          <View style={styles.titleWrap}>
            <Text accessibilityRole="header" style={styles.title} numberOfLines={1}>{props.title}</Text>
            {!!props.subtitle && <Text style={styles.subtitle} numberOfLines={1}>{props.subtitle}</Text>}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tutup"
            disabled={props.busy}
            hitSlop={10}
            onPress={props.onClose}
            style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.7 }, props.busy && { opacity: 0.4 }]}
          >
            <Icon name="times" size={14} color={colors.muted} />
          </Pressable>
        </View>

        {/* Scrollable Content */}
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.content, !props.footer && { paddingBottom: Math.max(insets.bottom, 24) }]}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          {props.children}
        </ScrollView>

        {/* Optional Sticky Footer */}
        {!!props.footer && (
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            {props.footer}
          </View>
        )}

        <LoadingOverlay visible={!!props.busy} label={props.busyLabel} />
        <DialogHost />
      </View>
    </Modal>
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
  content: { padding: 16, gap: 14 },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    gap: 10,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
});
