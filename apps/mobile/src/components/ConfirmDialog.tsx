import { useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, font, radius, tags } from '../styles/theme';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';

export type DialogTone = 'primary' | 'danger' | 'warn' | 'success' | 'info';

export type ActionOption = {
  label: string;
  tone?: 'default' | 'danger';
  icon?: IconName;
  onPress: () => void;
};

type DialogRequest =
  | {
      kind: 'confirm';
      title: string;
      message?: string;
      confirmText?: string;
      cancelText?: string;
      tone?: 'primary' | 'danger' | 'warn';
      icon?: IconName;
      onConfirm: () => void;
    }
  | {
      kind: 'alert';
      title: string;
      message?: string;
      okText?: string;
      tone?: DialogTone;
      icon?: IconName;
      onOk?: () => void;
    }
  | {
      kind: 'actions';
      title: string;
      message?: string;
      cancelText?: string;
      options: ActionOption[];
    };

let currentDialog: DialogRequest | null = null;
const listeners = new Set<() => void>();
const hostStack: number[] = [];
let nextHostId = 1;

const notify = () => listeners.forEach((fn) => fn());

export function showConfirm(opts: Omit<Extract<DialogRequest, { kind: 'confirm' }>, 'kind'>) {
  currentDialog = { kind: 'confirm', ...opts };
  notify();
}

export function showAlert(opts: Omit<Extract<DialogRequest, { kind: 'alert' }>, 'kind'>) {
  currentDialog = { kind: 'alert', ...opts };
  notify();
}

export function showActions(opts: Omit<Extract<DialogRequest, { kind: 'actions' }>, 'kind'>) {
  currentDialog = { kind: 'actions', ...opts };
  notify();
}

export function closeDialog() {
  if (!currentDialog) return;
  currentDialog = null;
  notify();
}

const TONE_STYLE: Record<DialogTone, { bg: string; fg: string; icon: IconName }> = {
  primary: { bg: colors.primary50, fg: colors.primary, icon: 'info' },
  info: { bg: tags.info.bg, fg: tags.info.fg, icon: 'info' },
  success: { bg: tags.success.bg, fg: tags.success.fg, icon: 'check' },
  warn: { bg: tags.warn.bg, fg: tags.warn.fg, icon: 'warning' },
  danger: { bg: '#fef2f2', fg: colors.danger, icon: 'warning' },
};

/**
 * Renders the active dialog inside the topmost mounted host (RootLayout or an open Sheet),
 * avoiding iOS's limitation against stacking two native `<Modal>` views.
 */
export function DialogHost() {
  const hostId = useRef(nextHostId++).current;
  const [, setTick] = useState(0);

  useEffect(() => {
    hostStack.push(hostId);
    const update = () => setTick((n) => n + 1);
    listeners.add(update);
    notify();
    return () => {
      listeners.delete(update);
      const idx = hostStack.indexOf(hostId);
      if (idx !== -1) hostStack.splice(idx, 1);
      notify();
    };
  }, [hostId]);

  const isTopHost = hostStack[hostStack.length - 1] === hostId;
  const dialog = isTopHost ? currentDialog : null;

  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.92)).current;

  useEffect(() => {
    if (!dialog) {
      opacity.setValue(0);
      scale.setValue(0.92);
      return;
    }
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 160,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        friction: 8,
        tension: 120,
        useNativeDriver: true,
      }),
    ]);
    anim.start();

    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeDialog();
      return true;
    });

    return () => {
      anim.stop();
      sub.remove();
    };
  }, [dialog, opacity, scale]);

  if (!dialog) return null;

  const dismiss = () => {
    const onOk = dialog.kind === 'alert' ? dialog.onOk : undefined;
    closeDialog();
    onOk?.();
  };

  if (dialog.kind === 'actions') {
    return (
      <Animated.View style={[styles.backdrop, { opacity }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={closeDialog} accessibilityLabel="Tutup" />
        <Animated.View style={[styles.card, styles.actionsCard, { transform: [{ scale }] }]}>
          <View style={styles.textBlock}>
            <Text accessibilityRole="header" style={styles.title}>{dialog.title}</Text>
            {!!dialog.message && <Text style={styles.message}>{dialog.message}</Text>}
          </View>

          <View style={styles.optionGroup}>
            {dialog.options.map((opt, idx) => {
              const danger = opt.tone === 'danger';
              return (
                <Pressable
                  key={opt.label}
                  accessibilityRole="button"
                  onPress={() => {
                    closeDialog();
                    opt.onPress();
                  }}
                  style={({ pressed }) => [
                    styles.optionRow,
                    idx > 0 && styles.optionRowBorder,
                    pressed && styles.optionRowPressed,
                  ]}
                >
                  {opt.icon && <Icon name={opt.icon} size={16} color={danger ? colors.danger : colors.text} />}
                  <Text style={[styles.optionLabel, danger && { color: colors.danger }]}>{opt.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <Button title={dialog.cancelText ?? 'Batal'} variant="secondary" onPress={closeDialog} />
        </Animated.View>
      </Animated.View>
    );
  }

  const tone: DialogTone = dialog.tone ?? (dialog.kind === 'confirm' ? 'primary' : 'info');
  const badge = TONE_STYLE[tone];
  const iconName = dialog.icon ?? badge.icon;

  return (
    <Animated.View style={[styles.backdrop, { opacity }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={dismiss} accessibilityLabel="Tutup" />
      <Animated.View style={[styles.card, { transform: [{ scale }] }]}>
        <View style={[styles.iconCircle, { backgroundColor: badge.bg }]}>
          <Icon name={iconName} size={22} color={badge.fg} />
        </View>

        <View style={styles.textBlock}>
          <Text accessibilityRole="header" style={styles.title}>{dialog.title}</Text>
          {!!dialog.message && <Text style={styles.message}>{dialog.message}</Text>}
        </View>

        {dialog.kind === 'confirm' ? (
          <View style={styles.btnRow}>
            <Button
              title={dialog.cancelText ?? 'Batal'}
              variant="secondary"
              onPress={closeDialog}
              style={styles.flexBtn}
            />
            <Button
              title={dialog.confirmText ?? 'Ya'}
              variant={dialog.tone === 'danger' ? 'danger' : undefined}
              onPress={() => {
                const fn = dialog.onConfirm;
                closeDialog();
                fn();
              }}
              style={styles.flexBtn}
            />
          </View>
        ) : (
          <Button
            title={dialog.okText ?? 'OK'}
            onPress={dismiss}
          />
        )}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 9999,
    elevation: 9999,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 20,
    gap: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 10,
  },
  actionsCard: { gap: 12 },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  textBlock: { gap: 6, alignItems: 'center' },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  message: {
    fontSize: font.body,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  btnRow: { flexDirection: 'row', gap: 10 },
  flexBtn: { flex: 1 },

  optionGroup: {
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.divider,
    overflow: 'hidden',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 13,
    paddingHorizontal: 14,
    backgroundColor: colors.white,
  },
  optionRowBorder: { borderTopWidth: 1, borderTopColor: colors.divider },
  optionRowPressed: { backgroundColor: colors.imageBg },
  optionLabel: { fontSize: font.body, fontWeight: '600', color: colors.text },
});
