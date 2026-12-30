import { useIsFocused } from 'expo-router';
import { useEffect, type EffectCallback } from 'react';

/**
 * Same contract as expo-router's useFocusEffect. That one waits for a focus event, which screens
 * mounted by the sign-in guard never receive, so they stayed on "Memuat..." after logging in.
 */
export function useFocusEffect(effect: EffectCallback) {
  const focused = useIsFocused();
  useEffect(() => (focused ? effect() : undefined), [focused, effect]);
}
