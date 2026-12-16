import type { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, Text } from 'react-native';

import { common } from '../styles/common';
import { Button } from './Button';
import { EmptyText } from './EmptyText';

/** Full-sheet single choice. `header` holds a search box or similar above the list. */
export function PickerModal(props: {
  title: string;
  items: { id: string; label: string; hint?: string }[] | null;
  onPick: (id: string) => void;
  onClose: () => void;
  header?: ReactNode;
}) {
  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={props.onClose}>
      <ScrollView contentContainerStyle={[common.screen, { flex: 0 }]} keyboardShouldPersistTaps="handled">
        <Text accessibilityRole="header" style={common.title}>{props.title}</Text>
        {props.header}
        {!props.items && <EmptyText>Memuat...</EmptyText>}
        {props.items?.length === 0 && <EmptyText>Tidak ada data.</EmptyText>}
        {props.items?.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            onPress={() => props.onPick(item.id)}
            style={[common.divided, { minHeight: 44 }]}
          >
            <Text style={common.message}>{item.label}</Text>
            {!!item.hint && <Text style={common.muted}>{item.hint}</Text>}
          </Pressable>
        ))}
        <Button title="Tutup" variant="text" onPress={props.onClose} />
      </ScrollView>
    </Modal>
  );
}
