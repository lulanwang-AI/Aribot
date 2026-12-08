import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Platform,
  FlatList,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Feather from "@expo/vector-icons/Feather";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useColors } from "@/hooks/useColors";
import { apiPost } from "@/lib/api";
import * as Haptics from "expo-haptics";
import { ErrorState, InlineError, RefreshButton } from "@/components/QueryState";
import { useAuth } from "@/lib/auth";
import { EVENTS_QUERY, type MobileEvent } from "@/lib/queries";

export default function CommunityScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const { user } = useAuth();
  const myId = user?.id;
  const queryClient = useQueryClient();
  const { data: events, isLoading, isRefetching, error, refetch } = useQuery(EVENTS_QUERY);
  const [rsvpError, setRsvpError] = useState<string | null>(null);

  // Optimistic toggle: the button flips at once and rolls back if the server refuses.
  const rsvp = useMutation({
    mutationFn: (eventId: string) => apiPost<MobileEvent>(`/api/mobile/events/${eventId}/rsvp`, {}),
    onMutate: async (eventId: string) => {
      setRsvpError(null);
      await queryClient.cancelQueries({ queryKey: EVENTS_QUERY.queryKey });
      const previous = queryClient.getQueryData<MobileEvent[]>(EVENTS_QUERY.queryKey);
      if (myId) {
        queryClient.setQueryData<MobileEvent[]>(EVENTS_QUERY.queryKey, (list) =>
          list?.map((e) => {
            if (e.id !== eventId) return e;
            const current = e.rsvps ?? [];
            return { ...e, rsvps: current.includes(myId) ? current.filter((id) => id !== myId) : [...current, myId] };
          }),
        );
      }
      return { previous };
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<MobileEvent[]>(EVENTS_QUERY.queryKey, (list) => list?.map((e) => (e.id === updated.id ? updated : e)));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },
    onError: (err, _eventId, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(EVENTS_QUERY.queryKey, ctx.previous);
      setRsvpError(err instanceof Error ? err.message : "Couldn't update your RSVP. Please try again.");
    },
  });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]} testID="screen-events">
      <View style={[styles.header, { paddingTop: isWeb ? 67 : insets.top + 4, backgroundColor: colors.background, borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Events</Text>
        <RefreshButton onPress={() => refetch()} refreshing={isRefetching} testID="button-refresh-events" />
      </View>
      <InlineError message={rsvpError} onDismiss={() => setRsvpError(null)} testID="text-rsvp-error" />
      <FlatList
        data={events || []}
        keyExtractor={item => item.id}
        renderItem={({ item }) => {
          const going = !!myId && !!item.rsvps?.includes(myId);
          const pending = rsvp.isPending && rsvp.variables === item.id;
          return (
            <View style={[styles.eventCard, { backgroundColor: colors.card, borderColor: colors.border }]} testID={`card-event-${item.id}`}>
              <View style={[styles.eventDate, { backgroundColor: colors.primary }]}>
                <Text style={styles.eventDateDay}>{new Date(item.date).getDate()}</Text>
                <Text style={styles.eventDateMonth}>{new Date(item.date).toLocaleString("default", { month: "short" })}</Text>
              </View>
              <View style={styles.eventInfo}>
                <Text style={[styles.eventTitle, { color: colors.foreground }]}>{item.title}</Text>
                <Text style={[styles.eventLocation, { color: colors.mutedForeground }]}>
                  {item.location}
                </Text>
                <View style={styles.eventMeta}>
                  {(item.cmeCredits ?? 0) > 0 && (
                    <View style={[styles.cmeBadge, { backgroundColor: "#10B981" + "18" }]}>
                      <Text style={[styles.cmeBadgeText, { color: "#10B981" }]}>{item.cmeCredits} CME</Text>
                    </View>
                  )}
                  <Text style={[styles.eventAttendeesText, { color: colors.mutedForeground }]} testID={`text-attending-${item.id}`}>{item.rsvps?.length || 0} attending</Text>
                </View>
              </View>
              <TouchableOpacity
                style={[styles.rsvpBtn, going
                  ? { backgroundColor: "transparent", borderWidth: 1, borderColor: colors.primary }
                  : { backgroundColor: colors.primary }, pending && { opacity: 0.6 }]}
                onPress={() => rsvp.mutate(item.id)}
                disabled={rsvp.isPending}
                accessibilityRole="button"
                accessibilityLabel={going ? "Cancel RSVP" : "RSVP"}
                testID={`button-rsvp-${item.id}`}
              >
                <Text style={[styles.rsvpText, going && { color: colors.primary }]}>{going ? "Going" : "RSVP"}</Text>
              </TouchableOpacity>
            </View>
          );
        }}
        contentContainerStyle={[styles.list, { paddingBottom: isWeb ? 34 + 84 : insets.bottom + 84 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
        ListEmptyComponent={isLoading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /> : error ? (
          <ErrorState error={error} onRetry={() => refetch()} testID="error-events" />
        ) : (
          <View style={styles.emptyState}>
            <Feather name="calendar" size={40} color={colors.mutedForeground} />
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No events yet</Text>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1 },
  headerTitle: { fontSize: 24, fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  list: { padding: 16, gap: 12 },
  eventCard: { flexDirection: "row", borderRadius: 14, padding: 14, borderWidth: 1, gap: 12, alignItems: "center" },
  eventDate: { width: 52, height: 52, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  eventDateDay: { color: "#fff", fontSize: 20, fontWeight: "700" as const, fontFamily: "Inter_700Bold" },
  eventDateMonth: { color: "rgba(255,255,255,0.8)", fontSize: 11, fontFamily: "Inter_500Medium", textTransform: "uppercase" as const },
  eventInfo: { flex: 1, gap: 3 },
  eventTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  eventLocation: { fontSize: 13, fontFamily: "Inter_400Regular" },
  eventMeta: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2 },
  cmeBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 5 },
  cmeBadgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  eventAttendeesText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  rsvpBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8 },
  rsvpText: { color: "#fff", fontSize: 13, fontFamily: "Inter_600SemiBold" },
  emptyState: { alignItems: "center", justifyContent: "center", paddingTop: 80, gap: 12 },
  emptyText: { fontSize: 16, fontFamily: "Inter_400Regular" },
});
