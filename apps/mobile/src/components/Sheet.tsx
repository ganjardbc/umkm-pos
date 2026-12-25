import type { ReactNode } from 'react';
import { Modal, ScrollView, Text } from 'react-native';

import { common } from '../styles/common';
import { LoadingOverlay } from './LoadingOverlay';

/** A form or detail on top of the page. While `busy` it cannot be dismissed. */
export function Sheet(props: { title: string; busy?: boolean; busyLabel?: string; onClose: () => void; children: ReactNode }) {
  return (
    <Modal animationType="slide" presentationStyle="pageSheet" onRequestClose={() => { if (!props.busy) props.onClose(); }}>
      <ScrollView contentContainerStyle={[common.screen, { flex: 0 }]} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
        <LoadingOverlay visible={!!props.busy} label={props.busyLabel} />
        <Text accessibilityRole="header" style={common.title}>{props.title}</Text>
        {props.children}
      </ScrollView>
    </Modal>
  );
}
