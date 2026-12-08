import Feather from "@expo/vector-icons/Feather";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { QueryClient, QueryClientProvider, focusManager } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect } from "react";
import { ActivityIndicator, AppState, Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { useColors } from "@/hooks/useColors";
import { ApiError } from "@/lib/api";
import { AuthProvider, useAuth } from "@/lib/auth";
import { ThemeProvider } from "@/lib/theme";

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Retrying a 4xx only delays the error the user needs to see.
      retry: (failureCount, error) => {
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
        return failureCount < 1;
      },
      staleTime: 30000,
    },
  },
});

/** Shown instead of the app while the saved session is checked, so no protected screen renders early. */
function StartupScreen() {
  const colors = useColors();
  const { offline, retry, signOut } = useAuth();
  return (
    <View style={[styles.startup, { backgroundColor: colors.background }]} testID="screen-startup">
      {offline ? (
        <>
          <Feather name="wifi-off" size={36} color={colors.mutedForeground} />
          <Text style={[styles.startupTitle, { color: colors.foreground }]}>Can't reach ARIbots</Text>
          <Text style={[styles.startupText, { color: colors.mutedForeground }]}>
            You're still signed in. Check your connection and try again.
          </Text>
          <TouchableOpacity style={[styles.startupBtn, { backgroundColor: colors.primary }]} onPress={retry} testID="button-startup-retry">
            <Text style={styles.startupBtnText}>Try again</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={signOut} style={{ padding: 10 }} testID="button-startup-sign-out">
            <Text style={[styles.startupText, { color: colors.mutedForeground }]}>Sign out</Text>
          </TouchableOpacity>
        </>
      ) : (
        <ActivityIndicator color={colors.primary} />
      )}
    </View>
  );
}

function RootLayoutNav({ fontsReady }: { fontsReady: boolean }) {
  const { user, loading, offline } = useAuth();
  // Native keeps the splash until fonts and the session check are both done.
  // Web never waits for fonts: text paints at once and swaps when they arrive.
  const ready = !loading && (fontsReady || Platform.OS === "web");

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return Platform.OS === "web" ? <StartupScreen /> : null;
  if (!user && offline) return <StartupScreen />;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!user}>
        <Stack.Screen name="login" options={{ headerShown: false, animation: "fade" }} />
      </Stack.Protected>
      <Stack.Protected guard={!!user}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="training" options={{ headerShown: false, animation: "slide_from_right" }} />
        <Stack.Screen name="messaging" options={{ headerShown: false, animation: "slide_from_right" }} />
        <Stack.Screen name="telemed" options={{ headerShown: false, animation: "slide_from_right" }} />
        <Stack.Screen name="clinical" options={{ headerShown: false, animation: "slide_from_right" }} />
        <Stack.Screen name="account" options={{ headerShown: false, animation: "slide_from_right" }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    ...Feather.font,
  });

  // Refetch stale data when the app returns to the foreground (web already does this on focus).
  useEffect(() => {
    if (Platform.OS === "web") return;
    const sub = AppState.addEventListener("change", (state) => focusManager.setFocused(state === "active"));
    return () => sub.remove();
  }, []);

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <KeyboardProvider>
              <ThemeProvider>
                <AuthProvider>
                  <RootLayoutNav fontsReady={fontsLoaded || !!fontError} />
                </AuthProvider>
              </ThemeProvider>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  startup: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 10 },
  startupTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  startupText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20 },
  startupBtn: { paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12, marginTop: 8 },
  startupBtnText: { color: "#fff", fontSize: 15, fontFamily: "Inter_600SemiBold" },
});
