import { HeaderHeightContext } from 'expo-router/react-navigation';
import { useContext, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { common } from '../styles/common';
import { colors } from '../styles/theme';
import { PageTitle } from './PageTitle';

/** A page that scrolls as a whole, large title included. `footer` stays pinned below it. */
export function Screen(props: { title?: string; titleBadge?: string; children: ReactNode; footer?: ReactNode; inTab?: boolean }) {
  const insets = useSafeAreaInsets();
  // Without it the footer stays behind the keyboard by the height of the header above this page.
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={headerHeight} style={common.fill}>
      <ScrollView contentContainerStyle={common.page} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {!!props.title && <PageTitle title={props.title} badge={props.titleBadge} />}
        {props.children}
      </ScrollView>
      {props.footer && (
        // A stack screen has to clear the home indicator itself; on a tab screen the tab bar already does.
        <View style={[styles.footer, { paddingBottom: props.inTab ? 16 : Math.max(insets.bottom, 16) }]}>{props.footer}</View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  footer: { padding: 16, gap: 8, backgroundColor: colors.white, borderTopWidth: 1, borderColor: colors.divider },
});
