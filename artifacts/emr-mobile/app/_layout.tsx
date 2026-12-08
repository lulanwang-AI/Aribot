import Feather from "@expo/vector-icons/Feather";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import React, { useEffect } from "react";
import { Platform, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { useColors } from "@/hooks/useColors";
import { shouldRetry } from "@/lib/api";
import { AuthProvider, useAuth } from "@/lib/auth";
import { useAppFocusRefetch } from "@/lib/emr";
import { ThemeProvider, useThemeScheme } from "@/lib/theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: shouldRetry, staleTime: 30_000 }, mutations: { retry: false } },
});

/**
 * Protected routes: while signed out only the sign-in screen exists, so no
 * data screen mounts (or fires requests) before there is a token; once signed
 * in the sign-in screen disappears and the router lands on the tabs. Every
 * chart, note and message route sits inside the signed-in guard.
 */
function Navigation({ fontsReady }: { fontsReady: boolean }) {
  const { user, loading } = useAuth();
  const scheme = useThemeScheme();
  const c = useColors();
  useAppFocusRefetch();

  // Fonts and the session check run in parallel; the splash stays up until
  // both are done so there is no blank frame between them. Web paints as soon
  // as the session is known and swaps the font in when it arrives.
  const ready = !loading && (fontsReady || Platform.OS === "web");
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: c.background }} testID="screen-starting" />;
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
          <Stack.Screen name="patient/[id]" />
          <Stack.Screen name="encounter/[id]" />
          <Stack.Screen name="note/[id]" />
          <Stack.Screen name="note/new" options={{ animation: "slide_from_bottom" }} />
          <Stack.Screen name="inbasket/[id]" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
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
