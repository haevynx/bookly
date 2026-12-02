import React from 'react';
import {
  Appearance,
  Pressable,
  SafeAreaView,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from './Text';
import { reportClientError } from '../services/telemetry';
import { useAppStore } from '../store/useAppStore';
import { darkPalette, lightPalette } from '../theme/ThemeProvider';
import { radii, spacing } from '../theme/tokens';
import { BooklyLogo } from './BooklyLogo';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'Unknown error',
    };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    if (__DEV__) {
      console.error('[Bookly ErrorBoundary]', error, info.componentStack);
    }
    void reportClientError({
      screen: 'ErrorBoundary',
      message: error.message || 'Unhandled render error',
      stack: [error.stack, info.componentStack].filter(Boolean).join('\n\n'),
    });
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: null });
  };

  override render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const appState = useAppStore.getState();
    const isDark =
      appState.themePreference === 'dark' ||
      (appState.themePreference === 'system' &&
        Appearance.getColorScheme() === 'dark');
    const colors = isDark ? darkPalette : lightPalette;
    const isVi = appState.language === 'vi';

    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: colors.background }]}
      >
        <View style={styles.container}>
          <BooklyLogo size={64} />

          <Text style={[styles.title, { color: colors.textPrimary }]}>
            {isVi ? 'Đã xảy ra sự cố bất ngờ' : 'Something went wrong'}
          </Text>

          <Text style={[styles.description, { color: colors.textSecondary }]}>
            {isVi
              ? 'Ứng dụng vừa gặp lỗi hiển thị. Dữ liệu lịch hẹn của bạn vẫn an toàn — hãy thử tải lại màn hình.'
              : 'The app ran into an unexpected error. Your booking data is safe — try reloading this screen.'}
          </Text>

          {__DEV__ && this.state.errorMessage ? (
            <View
              style={[
                styles.debugBox,
                {
                  backgroundColor: colors.surfaceMuted,
                  borderColor: colors.border,
                },
              ]}
            >
              <Text
                style={[styles.debugText, { color: colors.danger }]}
                numberOfLines={4}
              >
                {this.state.errorMessage}
              </Text>
            </View>
          ) : null}

          <Pressable
            onPress={this.handleReset}
            style={({ pressed }) => [
              styles.button,
              {
                backgroundColor: colors.brand,
                opacity: pressed ? 0.86 : 1,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={isVi ? 'Tải lại ứng dụng' : 'Reload app'}
          >
            <Text style={[styles.buttonText, { color: colors.white }]}>
              {isVi ? 'Tải lại màn hình' : 'Reload screen'}
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: 14,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: -0.4,
    marginTop: 6,
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    maxWidth: 320,
  },
  debugBox: {
    width: '100%',
    borderRadius: radii.md,
    borderWidth: 1,
    padding: 12,
    marginTop: 4,
  },
  debugText: {
    fontSize: 12,
    fontFamily: 'Courier',
  },
  button: {
    marginTop: 10,
    minHeight: 50,
    paddingHorizontal: 28,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
  },
});
