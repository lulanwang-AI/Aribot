import Feather from "@expo/vector-icons/Feather";
import React from "react";
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from "react-native";

import { useColors } from "@/hooks/useColors";

function messageOf(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. Please try again.";
}

/** Full-area error with a retry button, for a list or screen that failed to load. */
export function ErrorState({ error, onRetry, testID }: { error: unknown; onRetry?: () => void; testID?: string }) {
  const colors = useColors();
  return (
    <View style={styles.state} testID={testID}>
      <Feather name="wifi-off" size={36} color={colors.mutedForeground} />
      <Text style={[styles.title, { color: colors.foreground }]}>Couldn't load this</Text>
      <Text style={[styles.message, { color: colors.mutedForeground }]}>{messageOf(error)}</Text>
      {onRetry ? (
        <TouchableOpacity
          style={[styles.retry, { backgroundColor: colors.primary }]}
          onPress={onRetry}
          accessibilityRole="button"
          testID={testID ? `${testID}-retry` : "button-retry"}
        >
          <Feather name="refresh-cw" size={14} color="#fff" />
          <Text style={styles.retryText}>Try again</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

/** One-line error for a failed action (send, RSVP, save). */
export function InlineError({ message, onDismiss, testID }: { message: string | null | undefined; onDismiss?: () => void; testID?: string }) {
  if (!message) return null;
  return (
    <View style={styles.inline} testID={testID} accessibilityRole="alert">
      <Feather name="alert-circle" size={14} color="#b42318" />
      <Text style={styles.inlineText}>{message}</Text>
      {onDismiss ? (
        <TouchableOpacity onPress={onDismiss} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityLabel="Dismiss">
          <Feather name="x" size={14} color="#b42318" />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

/** Header refresh control. Pull-to-refresh does nothing on web, so screens show this everywhere. */
export function RefreshButton({ onPress, refreshing, testID }: { onPress: () => void; refreshing?: boolean; testID?: string }) {
  const colors = useColors();
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={refreshing}
      style={styles.refresh}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      accessibilityRole="button"
      accessibilityLabel="Refresh"
      testID={testID ?? "button-refresh"}
    >
      {refreshing ? <ActivityIndicator size="small" color={colors.primary} /> : <Feather name="refresh-cw" size={18} color={colors.foreground} />}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  state: { alignItems: "center", justifyContent: "center", paddingTop: 64, paddingHorizontal: 32, gap: 10 },
  title: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  message: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20 },
  retry: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, marginTop: 6 },
  retryText: { color: "#fff", fontSize: 14, fontFamily: "Inter_600SemiBold" },
  inline: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#fee4e2", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, marginHorizontal: 16, marginTop: 10 },
  inlineText: { flex: 1, color: "#b42318", fontSize: 13, fontFamily: "Inter_500Medium" },
  refresh: { width: 38, height: 38, alignItems: "center", justifyContent: "center" },
});
