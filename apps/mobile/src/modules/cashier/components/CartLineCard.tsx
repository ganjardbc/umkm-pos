import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Icon } from '../../../components/Icon';
import { QtyStepper } from '../../../components/QtyStepper';
import { Sheet } from '../../../components/Sheet';
import { rupiah } from '../../../helpers/format';
import { colors, font, radius } from '../../../styles/theme';
import * as cart from '../helpers/cart';

export function CartLineCard(props: {
  line: cart.Line;
  /** The product's stock is used up, across all of its lines. */
  full: boolean;
  onQty: (qty: number) => void;
  onNote: (note: string) => void;
}) {
  const { line: l, full, onQty, onNote } = props;
  const [noteOpen, setNoteOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const lineTotal = l.unitPrice * l.qty;
  const hasNote = !!l.note?.trim();

  const openNote = () => {
    setDraft(l.note ?? '');
    setNoteOpen(true);
  };

  const saveNote = () => {
    onNote(draft.trim());
    setNoteOpen(false);
  };

  const clearNote = () => {
    onNote('');
    setNoteOpen(false);
  };

  return (
    <>
      <Card style={styles.card}>
        {/* Top: Image + Product Info + Delete */}
        <View style={styles.head}>
          {!!l.thumbnail && (
            <Image accessibilityIgnoresInvertColors source={{ uri: l.thumbnail }} style={styles.image} />
          )}
          <View style={styles.info}>
            <View style={styles.titleRow}>
              <Text style={styles.name} numberOfLines={2}>{l.name}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Hapus ${l.name}`}
                hitSlop={10}
                onPress={() => onQty(0)}
                style={styles.removeBtn}
              >
                <Icon name="times" size={13} color={colors.muted} />
              </Pressable>
            </View>
            {!!l.category && <Text style={styles.category}>{l.category}</Text>}
            {!!l.options.length && (
              <View style={styles.optionsWrap}>
                {l.options.map((o) => (
                  <Text key={o.option_id} style={styles.optionText}>
                    {o.group_name}: {o.name}
                    {o.price_delta > 0 ? ` (+${rupiah(o.price_delta)})` : ''}
                  </Text>
                ))}
              </View>
            )}
          </View>
        </View>

        {/* Bottom: Price & Stepper */}
        <View style={styles.bottomRow}>
          <View style={styles.priceWrap}>
            <Text style={styles.subtotal}>{rupiah(lineTotal)}</Text>
            {l.qty > 1 && (
              <Text style={styles.unitHint}>{rupiah(l.unitPrice)} / item</Text>
            )}
          </View>

          <QtyStepper
            value={l.qty}
            onDecrement={() => onQty(l.qty - 1)}
            onIncrement={() => onQty(l.qty + 1)}
            disableIncrement={full}
            decrementLabel={`Kurangi ${l.name}`}
            incrementLabel={`Tambah ${l.name}`}
          />
        </View>

        {/* Note Trigger */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={hasNote ? `Ubah catatan untuk ${l.name}` : `Tambah catatan untuk ${l.name}`}
          onPress={openNote}
          style={({ pressed }) => [styles.noteTrigger, pressed && styles.noteTriggerPressed]}
        >
          <Text style={hasNote ? styles.noteValue : styles.notePlaceholder} numberOfLines={2}>
            {hasNote ? `Catatan: ${l.note}` : 'Tambah catatan...'}
          </Text>
          <Icon name="chevronRight" size={11} color={colors.faint} />
        </Pressable>
      </Card>

      {noteOpen && (
        <Sheet title="Catatan Item" onClose={() => setNoteOpen(false)}>
          <Text style={styles.sheetProduct}>{l.name}</Text>
          <View style={styles.inputWrap}>
            <TextInput
              accessibilityLabel={`Catatan untuk ${l.name}`}
              autoFocus
              maxLength={255}
              multiline
              onChangeText={setDraft}
              placeholder="Contoh: tidak pedas, es sedikit, bungkus terpisah..."
              placeholderTextColor={colors.faint}
              style={styles.noteInput}
              value={draft}
            />
            <Text style={styles.charCount}>{draft.length}/255</Text>
          </View>
          <View style={styles.sheetActions}>
            <Button title="Simpan Catatan" onPress={saveNote} />
            <View style={styles.sheetSecondaryRow}>
              <Button title="Batal" variant="secondary" onPress={() => setNoteOpen(false)} style={{ flex: 1 }} />
              {hasNote && (
                <Button title="Hapus Catatan" variant="danger" onPress={clearNote} style={{ flex: 1 }} />
              )}
            </View>
          </View>
        </Sheet>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 13, paddingHorizontal: 14, gap: 11 },
  head: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  image: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: colors.imageBg },
  info: { flex: 1, gap: 3 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  name: { flex: 1, fontSize: font.body, fontWeight: '700', color: colors.text, lineHeight: 20 },
  removeBtn: {
    width: 26,
    height: 26,
    borderRadius: radius.full,
    backgroundColor: colors.imageBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  category: { fontSize: font.caption, color: colors.muted },
  optionsWrap: { gap: 2, marginTop: 1 },
  optionText: { fontSize: font.caption, color: colors.muted },

  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  priceWrap: { gap: 1 },
  subtotal: { fontSize: font.lead, fontWeight: '800', color: colors.primary },
  unitHint: { fontSize: font.caption, color: colors.muted },

  noteTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  noteTriggerPressed: { opacity: 0.7 },
  notePlaceholder: { flex: 1, fontSize: font.caption, color: colors.faint },
  noteValue: { flex: 1, fontSize: font.caption, color: colors.text, fontStyle: 'italic' },

  sheetProduct: { fontSize: font.body, fontWeight: '600', color: colors.muted, marginTop: -4 },
  inputWrap: { gap: 6 },
  noteInput: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 104,
    fontSize: font.body,
    color: colors.text,
    textAlignVertical: 'top',
  },
  charCount: { fontSize: font.caption, color: colors.faint, textAlign: 'right' },
  sheetActions: { gap: 10, marginTop: 4 },
  sheetSecondaryRow: { flexDirection: 'row', gap: 10 },
});
