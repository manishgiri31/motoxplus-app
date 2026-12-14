import { DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { router, Stack, type Href } from 'expo-router';
import * as ScreenCapture from 'expo-screen-capture';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';
// Web-only page rules; Expo ignores global CSS on iOS/Android.
import '../global.css';

import { useAuth } from '@/auth/useAuth';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useIsOnline } from '@/hooks/use-online';
import { configureNotifications, getNotificationUrl } from '@/hooks/use-push-notifications';
import { AppProviders } from '@/providers/AppProviders';
import { NoConnectionScreen, OfflineBanner } from '@/src/components/auth/NoConnectionScreen';
import { AppSplash } from '@/src/components/ui/AppSplash';
import { NAV_BAR_FILL } from '@/src/components/ui/NavBarBackground';
import { colors, fonts, fontsToLoad, layout } from '@/src/theme';
import { initCrashReporting } from '@/utils/crashReporting';

// As early as possible, so errors during startup are reported. No-op unless
// this is a release build with EXPO_PUBLIC_SENTRY_DSN set.
initCrashReporting();

SplashScreen.preventAutoHideAsync();

// Light-only navigation theme: white canvas, ink text, soft separators. The
// app has no dark theme (see global.css).
const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.link,
    background: colors.paper,
    card: colors.paper,
    text: colors.ink,
    border: colors.lineSoft,
  },
};

// On wide web viewports keep the app in a centered column (capped at the same
// 1260px as page content) instead of stretching lists edge to edge. Native
// renders its children untouched.
function WebColumn({ children }: { children: React.ReactNode }) {
  if (Platform.OS !== 'web') return <>{children}</>;
  return (
    <View style={{ flex: 1, width: '100%', maxWidth: layout.contentMaxWidth, alignSelf: 'center', overflow: 'hidden' }}>
      {children}
    </View>
  );
}

function RootNavigator() {
  const { isAuthenticated, isLoading, isOffline, connectionError, isRetrying, retryConnection } = useAuth();
  const isOnline = useIsOnline();
  const [fontsLoaded, fontError] = useFonts(fontsToLoad);
  const ready = !isLoading && (fontsLoaded || !!fontError);

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync();
    }
  }, [ready]);

  useEffect(() => {
    // iOS-only: blurs the app's content in the app switcher / background
    // snapshot (credit limits, order totals, dealer pricing are visible on
    // most screens). Android's equivalent is FLAG_SECURE, which also blocks
    // in-app screenshots entirely — applied per-screen instead (see
    // ScreenCapture.usePreventScreenCapture on OTP/payment screens) rather
    // than app-wide, since dealers legitimately screenshot the catalog to
    // share with customers.
    if (Platform.OS === 'ios') {
      ScreenCapture.enableAppSwitcherProtectionAsync().catch(() => {});
    }
  }, []);

  useEffect(() => {
    // Foreground display behavior + the Android "orders" channel — has to
    // run before any notification could arrive, so it's set up unconditionally
    // here rather than after login (registerPushToken, in AuthProvider, is
    // the part gated on being logged in).
    configureNotifications();
    if (Platform.OS === 'web') return;

    // Tapping a push (background or killed-state) always has to at least
    // attempt this navigation — if the dealer isn't authenticated,
    // Stack.Protected above redirects to login instead of the order, which
    // is an acceptable degrade rather than something to special-case here.
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const url = getNotificationUrl(response.notification.request.content.data);
      if (url) router.push(url as Href);
    });
    return () => subscription.remove();
  }, []);

  if (!ready) {
    // White screen with just the wordmark fading in. The native launch screen
    // (plain white) is hidden the moment this has been laid out, so there is
    // no blank frame between the two.
    return <AppSplash onShown={() => SplashScreen.hideAsync()} />;
  }

  // Stored session, server unreachable, nothing cached to show: offer a
  // retry rather than the login screen (the tokens are still valid as far
  // as we know).
  if (connectionError && !isAuthenticated) {
    return (
      <>
        <NoConnectionScreen onRetry={retryConnection} retrying={isRetrying} />
        <StatusBar style="dark" />
      </>
    );
  }

  return (
    <ThemeProvider value={navigationTheme}>
      <WebColumn>
      <Stack
        screenOptions={{
          // Translucent white header with a 17px / 600 title.
          headerStyle: { backgroundColor: NAV_BAR_FILL },
          headerTintColor: colors.ink,
          headerTitleStyle: { fontFamily: fonts.body.semiBold, fontSize: 17 },
          contentStyle: { backgroundColor: colors.paper },
        }}
      >
        <Stack.Protected guard={isAuthenticated}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="product/[id]" options={{ title: 'Product' }} />
          <Stack.Screen name="category/[slug]" options={{ title: 'Category' }} />
          <Stack.Screen name="segment/[segment]" options={{ title: 'Vehicle segment' }} />
          <Stack.Screen name="vehicle-parts" options={{ title: 'Compatible parts' }} />
          <Stack.Screen name="order/[id]/index" options={{ title: 'Order' }} />
          <Stack.Screen name="order/[id]/tracking" options={{ title: 'Track order' }} />
          <Stack.Screen name="checkout" options={{ title: 'Checkout' }} />
          <Stack.Screen
            name="search"
            options={{ title: 'Search', headerShown: false, presentation: 'fullScreenModal', animation: 'slide_from_bottom', animationDuration: 280 }}
          />
          <Stack.Screen name="wishlist" options={{ title: 'Wishlist' }} />
          <Stack.Screen name="invoices" options={{ title: 'Invoices' }} />
          <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
          <Stack.Screen name="settings" options={{ title: 'Settings' }} />
          <Stack.Screen name="profile" options={{ title: 'Profile' }} />
          <Stack.Screen name="dealer-apply" options={{ title: 'Apply as a B2B dealer' }} />
          <Stack.Screen name="documents" options={{ title: 'Documents' }} />
          <Stack.Screen name="contact" options={{ title: 'Contact support' }} />
          <Stack.Screen name="invoice/[id]" options={{ title: 'Invoice' }} />
          <Stack.Screen name="verify-email" options={{ title: 'Verify email', presentation: 'modal' }} />
          <Stack.Screen name="verify-mobile" options={{ title: 'Verify mobile', presentation: 'modal' }} />
          <Stack.Screen name="change-email" options={{ title: 'Change email', presentation: 'modal' }} />
          <Stack.Screen name="sessions" options={{ title: 'Active sessions' }} />
          <Stack.Screen name="order/[id]/pay" options={{ title: 'Complete payment' }} />
        </Stack.Protected>

        <Stack.Protected guard={!isAuthenticated}>
          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        </Stack.Protected>
      </Stack>
      {!isOnline ? (
        <OfflineBanner label="You're offline" />
      ) : isOffline ? (
        <OfflineBanner label="Can't reach MotoXplus · showing saved account" />
      ) : null}
      </WebColumn>
      {/* Redesigned screens are light-only (bg paper) regardless of the
          system/Settings dark-mode preference, so "auto" would show white
          icons on a light background whenever dark mode is active — force
          dark icons since the redesign now covers most of the primary flow. */}
      <StatusBar style="dark" />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    // ProductGallery's pinch/pan/double-tap zoom uses GestureDetector, which
    // requires a GestureHandlerRootView ancestor somewhere in the tree —
    // without it, react-native-gesture-handler throws "GestureDetector must
    // be used as a descendant of GestureHandlerRootView" the moment any
    // screen using it mounts (every product detail screen). style={{flex:1}}
    // is required too — omitting it leaves the view collapsed to zero size.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ErrorBoundary>
        <AppProviders>
          <RootNavigator />
        </AppProviders>
      </ErrorBoundary>
    </GestureHandlerRootView>
  );
}
