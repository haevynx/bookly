import React from 'react';
import {
  type LinkingOptions,
  NavigationContainer,
} from '@react-navigation/native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { RootStackParamList } from '../navigation/types';
import { ThemeProvider, useTheme } from '../shared/theme/ThemeProvider';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['bookly://', 'https://bookly.vn', 'https://app.bookly.vn'],
  config: {
    screens: {
      CustomerTabs: {
        screens: {
          HomeTab: 'home',
          SearchTab: 'search',
          AppointmentsTab: 'appointments',
          NotificationsTab: 'notifications',
          ProfileTab: 'profile',
        },
      },
      BranchDetail: 'branch/:branchId',
      BusinessDetail: 'business/:businessIdOrSlug',
      BookingDetail: 'booking/:bookingId',
      SavedAndWaitlist: 'saved',
      Settings: 'settings',
      LegalDocument: 'legal/:type',
    },
  },
};

interface AppProvidersProps {
  children: React.ReactNode;
}

function ThemedNavigationContainer({ children }: AppProvidersProps) {
  const { navigationTheme } = useTheme();
  return (
    <NavigationContainer theme={navigationTheme} linking={linking}>
      {children}
    </NavigationContainer>
  );
}

export function AppProviders({ children }: AppProvidersProps): React.JSX.Element {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <ThemedNavigationContainer>{children}</ThemedNavigationContainer>
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
