import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { common } from '../styles/common';

/** Red message, announced by screen readers. `assertive` interrupts, for payments and other actions. */
export function ErrorText(props: { children: ReactNode; assertive?: boolean }) {
  return (
    <Text accessibilityLiveRegion={props.assertive ? 'assertive' : 'polite'} style={common.error}>
      {props.children}
    </Text>
  );
}
