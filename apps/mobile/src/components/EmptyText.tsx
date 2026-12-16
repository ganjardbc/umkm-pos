import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { common } from '../styles/common';

/** Centered hint for loading and empty states. */
export function EmptyText({ children }: { children: ReactNode }) {
  return <Text style={[common.muted, { textAlign: 'center' }]}>{children}</Text>;
}
