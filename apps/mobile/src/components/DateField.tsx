import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { monthCells, sameDay, startOfDay } from '../helpers/calendar';
import { common } from '../styles/common';
import { colors, radius } from '../styles/theme';
import { Button } from './Button';
import { Sheet } from './Sheet';

const DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const short = (d: Date) => d.toLocaleDateString('id-ID', { dateStyle: 'medium' });

/** Single-day DatePicker ("Tanggal"). No future days. */
export function DateField({ title, value, onChange }: { title: string; value: Date; onChange: (date: Date) => void }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => startOfDay(value));
  const move = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));
  const today = startOfDay(new Date());
  const lastMonth = month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth();

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${short(value)}`}
        onPress={() => {
          setMonth(startOfDay(value));
          setOpen(true);
        }}
        style={[common.input, common.between, { backgroundColor: colors.white }]}
      >
        <Text style={common.message}>{short(value)}</Text>
      </Pressable>
      {open && (
        <Sheet
          title={title}
          onClose={() => setOpen(false)}
          footer={<Button title="Batal" variant="secondary" onPress={() => setOpen(false)} />}
        >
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
              const selected = sameDay(day, value);
              const future = day > today;
              return (
                <Pressable
                  key={day.getTime()}
                  accessibilityRole="button"
                  accessibilityLabel={short(day)}
                  accessibilityState={{ selected, disabled: future }}
                  disabled={future}
                  onPress={() => {
                    onChange(day);
                    setOpen(false);
                  }}
                  style={[styles.cell, selected && styles.selected, future && common.disabled]}
                >
                  <Text style={[common.message, selected && { color: colors.white }]}>{day.getDate()}</Text>
                </Pressable>
              );
            })}
          </View>
        </Sheet>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center' },
  head: { height: 28, textAlign: 'center' },
  selected: { backgroundColor: colors.primary, borderRadius: radius.md },
});
