import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { monthCells, pickDay, type Range } from '../helpers/calendar';
import { common } from '../styles/common';
import { colors, radius } from '../styles/theme';
import { Button } from './Button';
import { Sheet } from './Sheet';

const DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const short = (d: Date) => d.toLocaleDateString('id-ID', { dateStyle: 'medium' });

/** The web's range DatePicker ("Periode"). No future days. */
export function DateRangeField({ title, value, onChange }: { title: string; value: Range; onChange: (range: Range) => void }) {
  const [draft, setDraft] = useState<Range | null>(null);
  const [month, setMonth] = useState(() => new Date());
  const label = !value.from ? null : value.to ? `${short(value.from)} - ${short(value.to)}` : `Sejak ${short(value.from)}`;
  const move = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));
  const today = new Date();
  const lastMonth = month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth();

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${label ?? 'semua tanggal'}`}
        onPress={() => {
          setMonth(value.from ?? new Date());
          setDraft(value);
        }}
        style={[common.input, common.between, { backgroundColor: colors.white }]}
      >
        <Text style={label ? common.message : common.placeholder}>{label ?? title}</Text>
      </Pressable>
      {draft && (
        <Sheet title={title} onClose={() => setDraft(null)}>
          <View style={common.between}>
            <Button small title="‹" variant="secondary" onPress={() => move(-1)} />
            <Text style={common.bold}>{month.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}</Text>
            <Button small title="›" variant="secondary" disabled={lastMonth} onPress={() => move(1)} />
          </View>
          <View style={styles.grid}>
            {DAYS.map((d) => (
              <Text key={d} style={[common.muted, styles.cell, styles.head]}>{d}</Text>
            ))}
            {monthCells(month.getFullYear(), month.getMonth()).map((day, i) => {
              if (!day) return <View key={`pad-${i}`} style={styles.cell} />;
              const time = day.getTime();
              const end = time === draft.from?.getTime() || time === draft.to?.getTime();
              const inside = !!draft.from && !!draft.to && day > draft.from && day < draft.to;
              const future = day > today;
              return (
                <Pressable
                  key={time}
                  accessibilityRole="button"
                  accessibilityLabel={short(day)}
                  accessibilityState={{ selected: end || inside, disabled: future }}
                  disabled={future}
                  onPress={() => setDraft(pickDay(draft, day))}
                  style={[styles.cell, inside && styles.inside, end && styles.end, future && common.disabled]}
                >
                  <Text style={[common.message, end && { color: colors.white }]}>{day.getDate()}</Text>
                </Pressable>
              );
            })}
          </View>
          <Button
            title="Terapkan"
            onPress={() => {
              onChange(draft);
              setDraft(null);
            }}
          />
          <Button
            title="Hapus periode"
            variant="text"
            onPress={() => {
              onChange({ from: null, to: null });
              setDraft(null);
            }}
          />
        </Sheet>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center' },
  head: { height: 28, textAlign: 'center' },
  inside: { backgroundColor: colors.primary50 },
  end: { backgroundColor: colors.primary, borderRadius: radius.md },
});
