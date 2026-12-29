import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { ErrorText } from '../../../components/ErrorText';
import { Field } from '../../../components/Field';
import { Icon } from '../../../components/Icon';
import { Sheet } from '../../../components/Sheet';
import { rupiah, thousands } from '../../../helpers/format';
import { toNumber } from '../../../helpers/number';
import { common } from '../../../styles/common';
import { colors, font, radius, tags } from '../../../styles/theme';
import { type OptionGroup } from '../helpers/form';

const newGroup = (): OptionGroup => ({
  name: '',
  is_required: false,
  allow_multiple: false,
  options: [{ name: '', price_delta: 0 }],
});

const cloneGroup = (g: OptionGroup): OptionGroup => ({
  ...g,
  options: g.options.length ? g.options.map((o) => ({ ...o })) : [{ name: '', price_delta: 0 }],
});

export function OptionGroupsEditor(props: { groups: OptionGroup[]; onChange: (groups: OptionGroup[]) => void }) {
  // index: null = closed, -1 = adding new group, >= 0 = editing existing group.
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [draft, setDraft] = useState<OptionGroup>(newGroup);
  const [error, setError] = useState('');

  const openNew = () => {
    setDraft(newGroup());
    setError('');
    setEditingIndex(-1);
  };

  const openEdit = (index: number) => {
    setDraft(cloneGroup(props.groups[index]));
    setError('');
    setEditingIndex(index);
  };

  const close = () => {
    setEditingIndex(null);
    setError('');
  };

  const saveDraft = () => {
    if (!draft.name.trim()) {
      setError('Nama grup wajib diisi.');
      return;
    }
    const cleanOptions = draft.options
      .map((o) => ({ ...o, name: o.name.trim() }))
      .filter((o) => o.name.length > 0);
    if (!cleanOptions.length) {
      setError('Tambahkan minimal 1 pilihan opsi.');
      return;
    }
    const saved: OptionGroup = { ...draft, name: draft.name.trim(), options: cleanOptions };
    if (editingIndex === -1) {
      props.onChange([...props.groups, saved]);
    } else if (editingIndex !== null) {
      props.onChange(props.groups.map((g, i) => (i === editingIndex ? saved : g)));
    }
    close();
  };

  const setOption = (idx: number, change: Partial<OptionGroup['options'][number]>) => {
    setDraft((prev) => ({
      ...prev,
      options: prev.options.map((o, k) => (k === idx ? { ...o, ...change } : o)),
    }));
    setError('');
  };

  return (
    <View style={{ gap: 12 }}>
      <View style={common.between}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text accessibilityRole="header" style={common.bold}>
            Opsi Produk{props.groups.length ? ` (${props.groups.length})` : ''}
          </Text>
          <Text style={common.muted}>Varian seperti ukuran, level gula, atau topping</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={openNew}
          style={({ pressed }) => [styles.addPill, pressed && { opacity: 0.75 }]}
        >
          <Icon name="plus" size={11} color={colors.primary600} />
          <Text style={styles.addPillText}>Tambah Grup</Text>
        </Pressable>
      </View>

      {props.groups.length === 0 && (
        <Pressable
          accessibilityRole="button"
          onPress={openNew}
          style={({ pressed }) => [styles.emptyBox, pressed && { opacity: 0.8 }]}
        >
          <Icon name="tags" size={18} color={colors.faint} />
          <Text style={common.muted}>Belum ada opsi. Ketuk untuk menambah grup varian.</Text>
        </Pressable>
      )}

      {props.groups.map((group, i) => (
        <Card key={i} onPress={() => openEdit(i)} style={styles.summaryCard}>
          <View style={styles.summaryTop}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={common.productName} numberOfLines={1}>
                {group.name || `Grup ${i + 1}`}
              </Text>
              <Text style={common.muted} numberOfLines={1}>
                {group.is_required ? 'Wajib' : 'Opsional'} · {group.allow_multiple ? 'Pilih banyak' : 'Pilih satu'} · {group.options.length} pilihan
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Hapus grup ${group.name || i + 1}`}
              hitSlop={10}
              onPress={(e) => {
                e.stopPropagation();
                props.onChange(props.groups.filter((_, idx) => idx !== i));
              }}
              style={({ pressed }) => [styles.removeBtn, pressed && { opacity: 0.7 }]}
            >
              <Text style={styles.removeText}>Hapus</Text>
            </Pressable>
          </View>
          {group.options.length > 0 && (
            <View style={[styles.optionChips, styles.optionChipsDivided]}>
              {group.options.map((o, n) => (
                <View key={n} style={styles.optionChip}>
                  <Text style={styles.optionChipText}>
                    {o.name || `Opsi ${n + 1}`}
                    {o.price_delta > 0 && (
                      <Text style={styles.optionChipPrice}> +{rupiah(o.price_delta)}</Text>
                    )}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </Card>
      ))}

      {editingIndex !== null && (
        <Sheet
          title={editingIndex === -1 ? 'Tambah Grup Opsi' : 'Ubah Grup Opsi'}
          onClose={close}
          footer={
            <View style={styles.sheetFooterRow}>
              <Button title="Batal" variant="secondary" onPress={close} style={{ flex: 1 }} />
              <Button title="Simpan" onPress={saveDraft} style={{ flex: 1 }} />
            </View>
          }
        >
          <Field
            label="Nama Grup"
            placeholder="Contoh: Ukuran, Level Gula"
            maxLength={80}
            value={draft.name}
            onChangeText={(name) => {
              setDraft((prev) => ({ ...prev, name }));
              setError('');
            }}
          />

          <View style={styles.toggleRow}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: draft.is_required }}
              onPress={() => setDraft((prev) => ({ ...prev, is_required: !prev.is_required }))}
              style={[styles.toggleChip, draft.is_required && styles.toggleChipOn]}
            >
              <Icon name="check" size={11} color={draft.is_required ? colors.primary600 : colors.faint} />
              <Text style={[styles.toggleText, draft.is_required && styles.toggleTextOn]}>Wajib dipilih</Text>
            </Pressable>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: draft.allow_multiple }}
              onPress={() => setDraft((prev) => ({ ...prev, allow_multiple: !prev.allow_multiple }))}
              style={[styles.toggleChip, draft.allow_multiple && styles.toggleChipOn]}
            >
              <Icon name="check" size={11} color={draft.allow_multiple ? colors.primary600 : colors.faint} />
              <Text style={[styles.toggleText, draft.allow_multiple && styles.toggleTextOn]}>Pilih banyak</Text>
            </Pressable>
          </View>

          <View style={styles.optionsBox}>
            <View style={styles.optionsHeader}>
              <Text style={[styles.colLabel, { flex: 1.4 }]}>PILIHAN</Text>
              <Text style={[styles.colLabel, { flex: 1 }]}>TAMBAHAN HARGA</Text>
              <View style={{ width: 28 }} />
            </View>
            {draft.options.map((option, n) => (
              <View key={n} style={styles.optionRow}>
                <TextInput
                  accessibilityLabel={`Opsi ${n + 1}`}
                  placeholder={`Opsi ${n + 1}`}
                  placeholderTextColor={colors.faint}
                  maxLength={80}
                  value={option.name}
                  onChangeText={(name) => setOption(n, { name })}
                  style={[styles.optInput, { flex: 1.4 }]}
                />
                <View style={[styles.priceWrap, { flex: 1 }]}>
                  <Text style={styles.pricePrefix}>+Rp</Text>
                  <TextInput
                    accessibilityLabel={`Tambahan harga opsi ${n + 1}`}
                    keyboardType="number-pad"
                    maxLength={12}
                    placeholder="0"
                    placeholderTextColor={colors.faint}
                    value={option.price_delta ? thousands(option.price_delta) : ''}
                    onChangeText={(text) => setOption(n, { price_delta: toNumber(text) })}
                    style={styles.priceInput}
                  />
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Hapus opsi ${n + 1}`}
                  hitSlop={8}
                  onPress={() =>
                    setDraft((prev) => ({
                      ...prev,
                      options: prev.options.filter((_, k) => k !== n),
                    }))
                  }
                  style={({ pressed }) => [styles.deleteOpt, pressed && { opacity: 0.7 }]}
                >
                  <Icon name="times" size={12} color={tags.danger.fg} />
                </Pressable>
              </View>
            ))}
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                setDraft((prev) => ({
                  ...prev,
                  options: [...prev.options, { name: '', price_delta: 0 }],
                }))
              }
              style={({ pressed }) => [styles.addOptionBtn, pressed && { opacity: 0.7 }]}
            >
              <Icon name="plus" size={11} color={colors.primary600} />
              <Text style={styles.addOptionText}>Tambah Pilihan</Text>
            </Pressable>
          </View>

          {!!error && <ErrorText>{error}</ErrorText>}
        </Sheet>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sheetFooterRow: { flexDirection: 'row', gap: 10 },
  addPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: radius.full,
    backgroundColor: colors.primary50,
  },
  addPillText: { fontSize: font.caption, fontWeight: '700', color: colors.primary600 },

  emptyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 18,
    paddingHorizontal: 14,
    borderRadius: radius.xl,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: colors.white,
  },

  summaryCard: { paddingVertical: 14, paddingHorizontal: 14, gap: 10 },
  summaryTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  removeBtn: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: radius.md, backgroundColor: tags.danger.bg },
  removeText: { fontSize: font.caption, fontWeight: '700', color: tags.danger.fg },
  optionChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  optionChipsDivided: { borderTopWidth: 1, borderColor: colors.divider, paddingTop: 10 },
  optionChip: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: radius.full,
    backgroundColor: colors.imageBg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  optionChipText: { fontSize: font.caption, color: colors.text, fontWeight: '600' },
  optionChipPrice: { fontSize: font.caption, color: colors.primary600, fontWeight: '700' },

  toggleRow: { flexDirection: 'row', gap: 8 },
  toggleChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: radius.md,
    backgroundColor: colors.imageBg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  toggleChipOn: { backgroundColor: colors.primary50, borderColor: colors.primary },
  toggleText: { fontSize: font.caption, fontWeight: '600', color: colors.muted },
  toggleTextOn: { color: colors.primary600, fontWeight: '700' },

  optionsBox: {
    gap: 8,
    padding: 10,
    borderRadius: radius.xl,
    backgroundColor: colors.imageBg,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  optionsHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 2 },
  colLabel: { fontSize: 10, fontWeight: '700', color: colors.muted, letterSpacing: 0.5 },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  optInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingVertical: 9,
    paddingHorizontal: 10,
    fontSize: font.body,
    color: colors.text,
    backgroundColor: colors.white,
  },
  priceWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 8,
    backgroundColor: colors.white,
  },
  pricePrefix: { fontSize: font.caption, color: colors.faint, fontWeight: '600' },
  priceInput: {
    flex: 1,
    paddingVertical: 9,
    paddingLeft: 4,
    fontSize: font.body,
    color: colors.text,
    textAlign: 'right',
  },
  deleteOpt: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
    backgroundColor: tags.danger.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    marginTop: 2,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.primary50,
  },
  addOptionText: { fontSize: font.caption, fontWeight: '700', color: colors.primary600 },
});
