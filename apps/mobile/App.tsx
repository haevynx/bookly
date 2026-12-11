import React from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AppProviders } from './src/app/AppProviders';
import { RootNavigator } from './src/navigation/RootNavigator';
import { AlertDialogHost } from './src/shared/components/AlertDialog';
import { ErrorBoundary } from './src/shared/components/ErrorBoundary';
import { OfflineBanner } from './src/shared/components/OfflineBanner';

export default function App(): React.JSX.Element {
  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={styles.root}>
        <AppProviders>
          <RootNavigator />
          <OfflineBanner />
          <AlertDialogHost />
        </AppProviders>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
