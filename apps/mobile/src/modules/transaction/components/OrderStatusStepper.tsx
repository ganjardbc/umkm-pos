import { StyleSheet, Text, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Icon } from '../../../components/Icon';
import { colors, font, radius, tags } from '../../../styles/theme';
import { ORDER_STEPS, orderStepIndex } from '../helpers/order';

/** 5-step horizontal order progress tracker with optional inline next-step button. */
export function OrderStatusStepper({
  status,
  action,
}: {
  status?: string;
  action?: { label: string; disabled?: boolean; onPress: () => void };
}) {
  const currentIdx = orderStepIndex(status);
  if (currentIdx === -1) return null;
  const completedAll = status === 'selesai';

  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title}>Progres Pesanan</Text>
        <Text style={[styles.stepCount, completedAll && { color: tags.success.fg }]}>
          {completedAll ? 'Selesai' : `Tahap ${currentIdx + 1} dari ${ORDER_STEPS.length}`}
        </Text>
      </View>

      <View style={styles.track}>
        {ORDER_STEPS.map((step, idx) => {
          const done = completedAll || idx < currentIdx;
          const active = !completedAll && idx === currentIdx;
          const lineDone = completedAll || idx < currentIdx;
          return (
            <View key={step.status} style={styles.stepCol}>
              {/* Left connector */}
              {idx > 0 && (
                <View style={[styles.lineLeft, (done || active) && styles.lineDone]} />
              )}
              {/* Right connector */}
              {idx < ORDER_STEPS.length - 1 && (
                <View style={[styles.lineRight, lineDone && styles.lineDone]} />
              )}

              <View
                style={[
                  styles.dot,
                  done && styles.dotDone,
                  active && styles.dotActive,
                ]}
              >
                {done ? (
                  <Icon name="check" size={10} color={colors.white} />
                ) : active ? (
                  <View style={styles.innerDot} />
                ) : (
                  <Text style={styles.dotNum}>{idx + 1}</Text>
                )}
              </View>

              <Text
                numberOfLines={1}
                style={[
                  styles.label,
                  done && styles.labelDone,
                  active && styles.labelActive,
                ]}
              >
                {step.label}
              </Text>
            </View>
          );
        })}
      </View>

      {!!action && !completedAll && (
        <View style={styles.actionRow}>
          <View style={styles.actionInfo}>
            <Text style={styles.actionCaption}>Langkah berikutnya</Text>
            <Text style={styles.actionHint} numberOfLines={1}>
              Lanjut ke tahap {ORDER_STEPS[currentIdx + 1]?.label ?? 'Selesai'}
            </Text>
          </View>
          <Button small title={action.label} disabled={action.disabled} onPress={action.onPress} />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 14, paddingHorizontal: 14, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: {
    fontSize: font.caption,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  stepCount: { fontSize: font.caption, fontWeight: '700', color: colors.primary },

  track: { flexDirection: 'row', alignItems: 'flex-start' },
  stepCol: { flex: 1, alignItems: 'center', gap: 6, position: 'relative' },
  lineLeft: {
    position: 'absolute',
    top: 11,
    left: 0,
    right: '50%',
    height: 2,
    backgroundColor: colors.divider,
  },
  lineRight: {
    position: 'absolute',
    top: 11,
    left: '50%',
    right: 0,
    height: 2,
    backgroundColor: colors.divider,
  },
  lineDone: { backgroundColor: colors.success },

  dot: {
    width: 24,
    height: 24,
    borderRadius: radius.full,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  dotDone: {
    backgroundColor: colors.success,
    borderColor: colors.success,
  },
  dotActive: {
    backgroundColor: colors.primary50,
    borderColor: colors.primary,
    borderWidth: 2,
  },
  innerDot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
  },
  dotNum: { fontSize: 10, fontWeight: '700', color: colors.faint },

  label: { fontSize: 10, fontWeight: '500', color: colors.faint, textAlign: 'center' },
  labelDone: { color: colors.text, fontWeight: '600' },
  labelActive: { color: colors.primary, fontWeight: '700' },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  actionInfo: { flex: 1, gap: 1 },
  actionCaption: { fontSize: 11, color: colors.muted },
  actionHint: { fontSize: font.label, fontWeight: '600', color: colors.text },
});
