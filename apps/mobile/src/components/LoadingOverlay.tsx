import { Modal, Platform, StyleSheet, View } from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';

import { colors, radius } from '../styles/theme';
import { Loading } from './Loading';

/** Popup that blocks the screen while something is being written to the server. */
export function LoadingOverlay({ visible, label = 'Memproses...' }: { visible: boolean; label?: string }) {
  if (!visible) return null;
  const body = (
    <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, styles.backdrop]}>
      <View style={styles.box}>
        <Loading label={label} />
      </View>
    </View>
  );
  // iOS: not a Modal, which cannot sit above an open sheet and races with alerts and navigation.
  return Platform.OS === 'ios' ? (
    <FullWindowOverlay>{body}</FullWindowOverlay>
  ) : (
    <Modal transparent statusBarTranslucent animationType="fade" onRequestClose={() => {}}>
      {body}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.35)' },
  box: { minWidth: 160, padding: 16, backgroundColor: colors.white, borderRadius: radius.xl },
});
