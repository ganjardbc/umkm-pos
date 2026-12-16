import { Text, View } from 'react-native';

import { common } from '../styles/common';
import { Button } from './Button';

export function ErrorRetry({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View>
      <Text accessibilityLiveRegion="polite" style={common.error}>{message}</Text>
      <Button title="Coba Lagi" variant="text" onPress={onRetry} />
    </View>
  );
}
