import React, { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import {
  type BottomTabBarProps,
  createBottomTabNavigator,
} from '@react-navigation/bottom-tabs';
import { createNativeBottomTabNavigator } from '@bottom-tabs/react-navigation';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import {
  Calendar,
  Home2,
  Notification,
  ProfileCircle,
  SearchNormal1,
} from '../shared/components/Icons';
import { BookingDetailScreen } from '../features/appointments/BookingDetailScreen';
import { MyAppointmentsScreen } from '../features/appointments/MyAppointmentsScreen';
import { RescheduleBookingScreen } from '../features/appointments/RescheduleBookingScreen';
import { ForgotPasswordScreen } from '../features/auth/ForgotPasswordScreen';
import { LoginScreen } from '../features/auth/LoginScreen';
import { RegisterScreen } from '../features/auth/RegisterScreen';
import { WelcomeScreen } from '../features/auth/WelcomeScreen';
import { BookingConfirmScreen } from '../features/booking/BookingConfirmScreen';
import { BookingSuccessScreen } from '../features/booking/BookingSuccessScreen';
import { ServiceSelectionScreen } from '../features/booking/ServiceSelectionScreen';
import { SlotSelectionScreen } from '../features/booking/SlotSelectionScreen';
import { StaffSelectionScreen } from '../features/booking/StaffSelectionScreen';
import { BranchDetailScreen } from '../features/businesses/BranchDetailScreen';
import { BusinessDetailScreen } from '../features/businesses/BusinessDetailScreen';
import { SearchScreen } from '../features/businesses/SearchScreen';
import { ChatInboxScreen } from '../features/chat/ChatInboxScreen';
import { ChatThreadScreen } from '../features/chat/ChatThreadScreen';
import { HomeScreen } from '../features/home/HomeScreen';
import { NotificationsScreen } from '../features/notifications/NotificationsScreen';
import { OnboardingScreen } from '../features/onboarding/OnboardingScreen';
import { SplashScreen } from '../features/onboarding/SplashScreen';
import { ChangePasswordScreen } from '../features/profile/ChangePasswordScreen';
import { EditProfileScreen } from '../features/profile/EditProfileScreen';
import { HelpSupportScreen } from '../features/profile/HelpSupportScreen';
import { LegalDocumentScreen } from '../features/profile/LegalDocumentScreen';
import { LoyaltyCardsScreen } from '../features/profile/LoyaltyCardsScreen';
import { PackagesWalletScreen } from '../features/profile/PackagesWalletScreen';
import { ProfileScreen } from '../features/profile/ProfileScreen';
import { SavedAndWaitlistScreen } from '../features/profile/SavedAndWaitlistScreen';
import { SettingsScreen } from '../features/profile/SettingsScreen';
import { restoreSessionFromKeychain } from '../shared/api/httpClient';
import { notificationsApi } from '../shared/api/notificationsApi';
import {
  syncPushTokenForSession,
  unregisterCurrentPushToken,
} from '../shared/services/pushNotifications';
import { useAppStore } from '../shared/store/useAppStore';
import { useAuthStore } from '../shared/store/useAuthStore';
import { APP_FONT_FAMILY } from '../shared/components/Text';
import { useI18n } from '../shared/i18n';
import { useTheme } from '../shared/theme/ThemeProvider';
import { FloatingAndroidTabBar } from './FloatingAndroidTabBar';
import type { CustomerTabParamList, RootStackParamList } from './types';

const NativeTab = createNativeBottomTabNavigator<CustomerTabParamList>();
const AndroidTab = createBottomTabNavigator<CustomerTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

function useUnreadNotificationBadge(): string | undefined {
  const authStatus = useAuthStore((s) => s.status);
  const query = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsApi.list({ page: 1, limit: 1 }),
    enabled: authStatus === 'authenticated',
  });
  const count = query.data?.meta.unreadCount ?? 0;
  if (count <= 0) return undefined;
  return count > 9 ? '9+' : String(count);
}

/**
 * iOS Native Bottom Tab Bar (`UITabBarController` / SwiftUI `TabView`)
 * Uses native SF Symbols and automatically renders Apple Liquid Glass on iOS 26+.
 */
function IOSNativeTabs(): React.JSX.Element {
  const unreadBadge = useUnreadNotificationBadge();
  const { colors } = useTheme();
  const { t } = useI18n();

  return (
    <NativeTab.Navigator
      tabBarActiveTintColor={colors.brand}
      tabBarInactiveTintColor={colors.textMuted}
      tabLabelStyle={{ fontFamily: APP_FONT_FAMILY }}
      hapticFeedbackEnabled
    >
      <NativeTab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{
          title: t.tabs.home,
          tabBarIcon: ({ focused }) => ({
            sfSymbol: focused ? 'house.fill' : 'house',
          }),
        }}
      />
      <NativeTab.Screen
        name="SearchTab"
        component={SearchScreen}
        options={{
          title: t.tabs.search,
          tabBarIcon: () => ({
            sfSymbol: 'magnifyingglass',
          }),
        }}
      />
      <NativeTab.Screen
        name="AppointmentsTab"
        component={MyAppointmentsScreen}
        options={{
          title: t.tabs.appointments,
          tabBarIcon: () => ({
            sfSymbol: 'calendar',
          }),
        }}
      />
      <NativeTab.Screen
        name="NotificationsTab"
        component={NotificationsScreen as React.ComponentType<object>}
        options={{
          title: t.tabs.notifications,
          tabBarBadge: unreadBadge,
          tabBarIcon: ({ focused }) => ({
            sfSymbol: focused ? 'bell.fill' : 'bell',
          }),
        }}
      />
      <NativeTab.Screen
        name="ProfileTab"
        component={ProfileScreen}
        options={{
          title: t.tabs.profile,
          tabBarIcon: ({ focused }) => ({
            sfSymbol: focused ? 'person.crop.circle.fill' : 'person.crop.circle',
          }),
        }}
      />
    </NativeTab.Navigator>
  );
}

function renderAndroidTabBar(props: BottomTabBarProps): React.JSX.Element {
  return <FloatingAndroidTabBar {...props} />;
}

/**
 * Android Floating Capsule Tab Bar styled to mirror iOS 26 Liquid Glass using Iconsax.
 */
function AndroidCustomTabs(): React.JSX.Element {
  const unreadBadge = useUnreadNotificationBadge();
  const { colors } = useTheme();
  const { t } = useI18n();

  return (
    <AndroidTab.Navigator
      tabBar={renderAndroidTabBar}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <AndroidTab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{
          title: t.tabs.home,
          tabBarIcon: ({ focused, color }) => (
            <Home2
              size={21}
              color={color}
              variant={focused ? 'Bold' : 'Linear'}
            />
          ),
        }}
      />
      <AndroidTab.Screen
        name="SearchTab"
        component={SearchScreen}
        options={{
          title: t.tabs.search,
          tabBarIcon: ({ focused, color }) => (
            <SearchNormal1
              size={21}
              color={color}
              variant={focused ? 'Bold' : 'Linear'}
            />
          ),
        }}
      />
      <AndroidTab.Screen
        name="AppointmentsTab"
        component={MyAppointmentsScreen}
        options={{
          title: t.tabs.appointments,
          tabBarIcon: ({ focused, color }) => (
            <Calendar
              size={21}
              color={color}
              variant={focused ? 'Bold' : 'Linear'}
            />
          ),
        }}
      />
      <AndroidTab.Screen
        name="NotificationsTab"
        component={NotificationsScreen as React.ComponentType<object>}
        options={{
          title: t.tabs.notifications,
          tabBarBadge: unreadBadge,
          tabBarIcon: ({ focused, color }) => (
            <Notification
              size={21}
              color={color}
              variant={focused ? 'Bold' : 'Linear'}
            />
          ),
        }}
      />
      <AndroidTab.Screen
        name="ProfileTab"
        component={ProfileScreen}
        options={{
          title: t.tabs.profile,
          tabBarIcon: ({ focused, color }) => (
            <ProfileCircle
              size={21}
              color={color}
              variant={focused ? 'Bold' : 'Linear'}
            />
          ),
        }}
      />
    </AndroidTab.Navigator>
  );
}

function CustomerTabs(): React.JSX.Element {
  return Platform.OS === 'ios' ? <IOSNativeTabs /> : <AndroidCustomTabs />;
}

export function RootNavigator(): React.JSX.Element {
  const authStatus = useAuthStore((s) => s.status);
  const hasSeenOnboarding = useAppStore((s) => s.hasSeenOnboarding);
  const { isDark } = useTheme();
  const [minSplashDone, setMinSplashDone] = useState(false);

  useEffect(() => {
    void restoreSessionFromKeychain();
    const timer = setTimeout(() => setMinSplashDone(true), 520);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (authStatus === 'authenticated') {
      void syncPushTokenForSession();
    } else if (authStatus === 'guest') {
      void unregisterCurrentPushToken();
    }
  }, [authStatus]);

  if (authStatus === 'bootstrapping' || !minSplashDone) {
    return <SplashScreen />;
  }

  const initialRouteName: keyof RootStackParamList =
    authStatus === 'authenticated' || hasSeenOnboarding
      ? 'CustomerTabs'
      : 'Onboarding';

  return (
    <Stack.Navigator
      initialRouteName={initialRouteName}
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        gestureEnabled: true,
        statusBarStyle: isDark ? 'light' : 'dark',
      }}
    >
      <Stack.Screen
        name="Onboarding"
        component={OnboardingScreen}
        options={{
          animation: 'fade',
          gestureEnabled: false,
          statusBarStyle: 'light',
        }}
      />
      <Stack.Screen
        name="Welcome"
        component={WelcomeScreen}
        options={{ animation: 'fade', statusBarStyle: 'light' }}
      />
      <Stack.Screen
        name="CustomerTabs"
        component={CustomerTabs}
        options={{ statusBarStyle: isDark ? 'light' : 'dark' }}
      />
      <Stack.Screen
        name="Login"
        component={LoginScreen}
        options={{ animation: 'slide_from_bottom', statusBarStyle: 'light' }}
      />
      <Stack.Screen
        name="Register"
        component={RegisterScreen}
        options={{ statusBarStyle: 'light' }}
      />
      <Stack.Screen
        name="ForgotPassword"
        component={ForgotPasswordScreen}
        options={{ statusBarStyle: 'light' }}
      />
      <Stack.Screen name="BusinessDetail" component={BusinessDetailScreen} />
      <Stack.Screen name="BranchDetail" component={BranchDetailScreen} />
      <Stack.Screen
        name="ServiceSelection"
        component={ServiceSelectionScreen}
      />
      <Stack.Screen name="StaffSelection" component={StaffSelectionScreen} />
      <Stack.Screen name="SlotSelection" component={SlotSelectionScreen} />
      <Stack.Screen name="BookingConfirm" component={BookingConfirmScreen} />
      <Stack.Screen
        name="BookingSuccess"
        component={BookingSuccessScreen}
        options={{ animation: 'fade', gestureEnabled: false }}
      />
      <Stack.Screen name="BookingDetail" component={BookingDetailScreen} />
      <Stack.Screen
        name="RescheduleBooking"
        component={RescheduleBookingScreen}
      />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
      <Stack.Screen name="LoyaltyCards" component={LoyaltyCardsScreen} />
      <Stack.Screen name="PackagesWallet" component={PackagesWalletScreen} />
      <Stack.Screen name="ChatInbox" component={ChatInboxScreen} />
      <Stack.Screen name="ChatThread" component={ChatThreadScreen} />
      <Stack.Screen
        name="SavedAndWaitlist"
        component={SavedAndWaitlistScreen}
      />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />
      <Stack.Screen name="LegalDocument" component={LegalDocumentScreen} />
    </Stack.Navigator>
  );
}
