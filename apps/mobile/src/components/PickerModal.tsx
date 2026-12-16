import { useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';

import { common } from '../styles/common';
import { Button } from './Button';
import { ChoiceMark } from './ChoiceMark';
import { EmptyState } from './EmptyState';
import { ErrorRetry } from './ErrorRetry';
import { Loading } from './Loading';

/** Single choice, looking like the product option sheet: pick one, then confirm. `header` holds a search box or similar. */
export function PickerModal(props: {
  title: string;
  items: { id: string; label: string; hint?: string }[] | null;
  selected?: string;
  confirmTitle: string;
  onPick: (id: string) => void;
  onClose: () => void;
  header?: ReactNode;
  error?: { message: string; onRetry: () => void };
}) {
  const [chosen, setChosen] = useState(props.selected);
  // A search can drop the chosen row from the list.
  const listed = !!props.items?.some((item) => item.id === chosen);

  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={props.onClose}>
      <ScrollView contentContainerStyle={[common.screen, { flex: 0 }]} keyboardShouldPersistTaps="handled">
        <Text accessibilityRole="header" style={common.title}>{props.title}</Text>
        {props.header}
        {!props.items && !props.error && <Loading />}
        {props.error && <ErrorRetry {...props.error} />}
        {props.items?.length === 0 && <EmptyState icon="list" title="Tidak ada data" />}
        <View style={{ gap: 4 }}>
          {props.items?.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: item.id === chosen }}
              onPress={() => setChosen(item.id)}
              style={[common.between, { minHeight: 44 }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={common.message}>{item.label}</Text>
                {!!item.hint && <Text style={common.muted}>{item.hint}</Text>}
              </View>
              <ChoiceMark on={item.id === chosen} />
            </Pressable>
          ))}
        </View>
        <Button title={props.confirmTitle} disabled={!listed} onPress={() => chosen && props.onPick(chosen)} />
        <Button title="Batal" variant="text" onPress={props.onClose} />
      </ScrollView>
    </Modal>
  );
}
