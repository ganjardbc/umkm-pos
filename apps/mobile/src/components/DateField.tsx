import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { monthCells, sameDay, startOfDay } from '../helpers/calendar';
import { common } from '../styles/common';
import { colors, radius } from '../styles/theme';
import { Button } from './Button';
import { Sheet } from './Sheet';

const DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const short = (d: Date) => d.toLocaleDateString('id-ID', { dateStyle: 'medium' });

/** Single-day DatePicker ("Tanggal"). No future days, unless `min` is given: then any day from there on. */
export function DateField({
  title,
  value,
  onChange,
  min,
  showLabel,
  onClear,
}: {
  title: string;
  value: Date | null;
  onChange: (date: Date) => void;
  min?: Date;
  /** Name the field above it, as in a form. */
  showLabel?: boolean;
  /** Makes the date optional. */
  onClear?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => startOfDay(value ?? new Date()));
  const move = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));
  const today = startOfDay(new Date());
  const lastMonth = !min && month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth();
  const label = value ? short(value) : null;

  return (
    <View style={{ gap: 8 }}>
      {showLabel && <Text style={common.label}>{title}</Text>}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${label ?? 'belum dipilih'}`}
        onPress={() => {
          setMonth(startOfDay(value ?? min ?? new Date()));
          setOpen(true);
        }}
        style={[common.input, common.between, { backgroundColor: colors.white }]}
      >
        <Text style={label ? common.message : common.placeholder}>{label ?? 'Pilih tanggal'}</Text>
      </Pressable>
      {open && (
        <Sheet
          title={title}
          onClose={() => setOpen(false)}
          footer={
            onClear && value ? (
              <Button
                title="Kosongkan"
                variant="secondary"
                onPress={() => {
                  onClear();
                  setOpen(false);
                }}
              />
            ) : (
              <Button title="Batal" variant="secondary" onPress={() => setOpen(false)} />
            )
          }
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
              const blocked = min ? day < startOfDay(min) : day > today;
              return (
                <Pressable
                  key={day.getTime()}
                  accessibilityRole="button"
                  accessibilityLabel={short(day)}
                  accessibilityState={{ selected, disabled: blocked }}
                  disabled={blocked}
                  onPress={() => {
                    onChange(day);
                    setOpen(false);
                  }}
                  style={[styles.cell, selected && styles.selected, blocked && common.disabled]}
                >
                  <Text style={[common.message, selected && { color: colors.white }]}>{day.getDate()}</Text>
                </Pressable>
              );
            })}
          </View>
        </Sheet>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center' },
  head: { height: 28, textAlign: 'center' },
  selected: { backgroundColor: colors.primary, borderRadius: radius.md },
});
