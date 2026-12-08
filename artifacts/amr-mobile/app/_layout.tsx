import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import Feather from "@expo/vector-icons/Feather";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import React, { useEffect } from "react";
import { ActivityIndicator, Platform, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { useColors } from "@/hooks/useColors";
import { isClientError } from "@/lib/api";
import { AuthProvider, useAuth } from "@/lib/auth";
import { useAppFocusRefetch } from "@/lib/query";
import { ThemeProvider, useThemeScheme } from "@/lib/theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // A 4xx will not get better on a second try; only retry transport and
      // server failures, once.
      retry: (failureCount, error) => !isClientError(error) && failureCount < 1,
      staleTime: 30_000,
    },
  },
});

/**
 * Protected routes: while signed out only the sign-in screen exists, so no
 * data screen mounts (or fires requests) before there is a token; once signed
 * in the sign-in screen disappears and the router lands on the tabs. Every
 * data screen, including the detail routes, sits behind the guard.
 */
function Navigation({ fontsReady }: { fontsReady: boolean }) {
  const { user, loading } = useAuth();
  const scheme = useThemeScheme();
  const c = useColors();
  useAppFocusRefetch();

  // The browser falls back to a system font until Inter arrives, so the web
  // build never waits on font files; native keeps the splash up for both.
  const ready = !loading && (fontsReady || Platform.OS === "web");

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) {
    // Native still shows the splash here. On web this replaces a blank page.
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: c.background }} testID="boot-loading">
        <ActivityIndicator color={c.primary} />
      </View>
    );
  }

  const signedIn = Boolean(user);
  return (
    <>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.background } }}>
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="login" options={{ animation: "fade" }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="intake" options={{ animation: "slide_from_bottom" }} />
          <Stack.Screen name="ari" options={{ animation: "slide_from_right" }} />
          <Stack.Screen name="case/[id]" />
          <Stack.Screen name="agent/[id]" />
          <Stack.Screen name="syndrome/[id]" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  // Fonts load alongside the session check instead of in front of it.
  const [fontsLoaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, ...Feather.font });

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <ThemeProvider>
              <AuthProvider>
                <Navigation fontsReady={fontsLoaded || Boolean(fontError)} />
              </AuthProvider>
            </ThemeProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
