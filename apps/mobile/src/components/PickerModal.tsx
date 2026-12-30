import { useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, font, radius } from '../styles/theme';
import { Avatar } from './Avatar';
import { Button } from './Button';
import { EmptyState } from './EmptyState';
import { ErrorRetry } from './ErrorRetry';
import { Icon } from './Icon';
import { Loading } from './Loading';

/** Single choice sheet: sticky header, scrollable selectable list, and sticky confirm/cancel footer. */
export function PickerModal(props: {
  title: string;
  items: { id: string; label: string; hint?: string }[] | null;
  selected?: string;
  confirmTitle?: string;
  onPick: (id: string) => void;
  onClose: () => void;
  header?: ReactNode;
  error?: { message: string; onRetry: () => void };
  /** Show circular initial avatars on each row (use for people / customers / users). */
  avatar?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  const insets = useSafeAreaInsets();
  const [chosen, setChosen] = useState(props.selected);
  // A search can drop the chosen row from the list.
  const listed = !!props.items?.some((item) => item.id === chosen);

  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={props.onClose}>
      <View style={styles.root}>
        {/* Sticky Header */}
        <View style={styles.topBar}>
          <Text accessibilityRole="header" style={styles.title}>{props.title}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tutup"
            hitSlop={10}
            onPress={props.onClose}
            style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.7 }]}
          >
            <Icon name="times" size={14} color={colors.muted} />
          </Pressable>
        </View>

        {!!props.header && <View style={styles.headerSlot}>{props.header}</View>}

        {/* Scrollable List */}
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          {!props.items && !props.error && <Loading />}
          {props.error && <ErrorRetry {...props.error} />}
          {props.items?.length === 0 && (
            <EmptyState
              icon={props.avatar ? 'users' : 'list'}
              title={props.emptyTitle ?? 'Tidak ada data'}
              description={props.emptyDescription}
            />
          )}
          {props.items?.map((item) => {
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
                {props.avatar && <Avatar name={item.label} size={38} round />}
                <View style={styles.itemBody}>
                  <Text style={[styles.itemLabel, active && styles.itemLabelActive]} numberOfLines={1}>
                    {item.label}
                  </Text>
                  {!!item.hint && (
                    <Text style={styles.itemHint} numberOfLines={1}>
                      {item.hint}
                    </Text>
                  )}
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
          <Button title="Batal" variant="secondary" onPress={props.onClose} style={styles.cancelBtn} />
          <Button
            title={props.confirmTitle ?? 'Pilih'}
            disabled={!listed}
            onPress={() => chosen !== undefined && props.onPick(chosen)}
            style={styles.confirmBtn}
          />
        </View>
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
  title: { flex: 1, fontSize: font.title, fontWeight: '700', color: colors.text },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    backgroundColor: colors.imageBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSlot: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 10,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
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
  itemHint: { fontSize: font.caption, color: colors.muted },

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
  cancelBtn: { flex: 1 },
  confirmBtn: { flex: 1 },
});
