import React, { useEffect, useRef, useState } from "react";
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput,
  ActivityIndicator, Platform, KeyboardAvoidingView, RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Feather from "@expo/vector-icons/Feather";
import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { apiGet, apiPost } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import * as Haptics from "expo-haptics";
import { ErrorState, InlineError, RefreshButton } from "@/components/QueryState";

export default function MessagingScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const isWeb = Platform.OS === "web";
  const { user } = useAuth();
  const myId = user?.id;
  const [selectedThread, setSelectedThread] = useState<string | null>(null);
  const [msgInput, setMsgInput] = useState("");

  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const listRef = useRef<FlatList<any>>(null);

  const { data: threads, isLoading: threadsLoading, isRefetching: threadsRefetching, error: threadsError, refetch: refetchThreads } = useQuery({
    queryKey: ["threads"],
    queryFn: () => apiGet<any[]>("/api/mobile/messaging/threads"),
    staleTime: 30000,
  });

  const { data: messages, isLoading: messagesLoading, isRefetching: messagesRefetching, error: messagesError, refetch: refetchMessages } = useQuery({
    queryKey: ["messages", selectedThread],
    queryFn: () => apiGet<any[]>(`/api/mobile/messaging/threads/${selectedThread}/messages`),
    enabled: !!selectedThread,
    staleTime: 15000,
  });

  // Keep the newest message in view when a thread opens or a message arrives.
  const messageCount = messages?.length ?? 0;
  useEffect(() => {
    if (!messageCount) return;
    const timer = setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(timer);
  }, [messageCount, selectedThread]);

  /** Everyone in the thread except the signed-in user. */
  function threadTitle(thread: any, fallback: string): string {
    const others = (thread?.participants || []).filter((p: any) => p && p.id !== myId);
    const names = (others.length ? others : thread?.participants || []).map((p: any) => p?.name).filter(Boolean);
    return names.join(", ") || fallback;
  }

  async function sendMessage() {
    const content = msgInput.trim();
    // `sending` blocks a second tap or a repeated Enter while the first is in flight.
    if (!content || !selectedThread || sending) return;
    setSending(true);
    setSendError(null);
    try {
      await apiPost(`/api/mobile/messaging/threads/${selectedThread}/messages`, { content });
      setMsgInput("");
      await refetchMessages();
      refetchThreads();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (e: any) {
      // The draft stays in the input so nothing typed is lost.
      setSendError(e?.message || "Message not sent. Please try again.");
    } finally {
      setSending(false);
    }
  }

  if (selectedThread) {
    const thread = threads?.find(t => t.id === selectedThread);
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]} testID="screen-thread">
        <View style={[styles.header, { paddingTop: isWeb ? 67 : insets.top + 4, borderBottomColor: colors.border }]}>
          <TouchableOpacity onPress={() => { setSelectedThread(null); setSendError(null); }} style={styles.backBtn} accessibilityLabel="Back to messages" testID="button-thread-back">
            <Feather name="arrow-left" size={22} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: colors.foreground }]} numberOfLines={1}>
            {threadTitle(thread, "Chat")}
          </Text>
          <RefreshButton onPress={() => refetchMessages()} refreshing={messagesRefetching} testID="button-refresh-thread" />
        </View>
        <FlatList
          ref={listRef}
          style={{ flex: 1 }}
          data={messages || []}
          keyExtractor={item => item.id}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={messagesLoading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /> : messagesError ? (
            <ErrorState error={messagesError} onRetry={() => refetchMessages()} testID="error-thread" />
          ) : (
            <View style={styles.emptyState}>
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No messages in this conversation yet</Text>
            </View>
          )}
          renderItem={({ item }) => (
            <View testID={`message-${item.id}`} style={[styles.msgRow, item.senderId === myId ? styles.msgRowRight : styles.msgRowLeft]}>
              <View style={[styles.msgBubble, item.senderId === myId
                ? { backgroundColor: colors.primary }
                : { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }
              ]}>
                <Text style={[styles.msgText, { color: item.senderId === myId ? "#fff" : colors.foreground }]}>
                  {item.content}
                </Text>
              </View>
            </View>
          )}
          contentContainerStyle={[styles.msgList, { paddingBottom: 16 }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        />
        <InlineError message={sendError} onDismiss={() => setSendError(null)} testID="text-send-error" />
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={0}>
          <View style={[styles.inputBar, { borderTopColor: colors.border, paddingBottom: isWeb ? 34 : insets.bottom + 10 }]}>
            <TextInput
              style={[styles.inputField, { backgroundColor: colors.input, color: colors.foreground, borderColor: colors.border }]}
              value={msgInput}
              onChangeText={setMsgInput}
              placeholder="Type a message..."
              placeholderTextColor={colors.mutedForeground}
              onSubmitEditing={sendMessage}
              returnKeyType="send"
              editable={!sending}
              maxLength={4000}
              testID="input-message"
            />
            <TouchableOpacity
              style={[styles.sendBtn, { backgroundColor: colors.primary }, (sending || !msgInput.trim()) && { opacity: 0.5 }]}
              onPress={sendMessage}
              disabled={sending || !msgInput.trim()}
              accessibilityLabel="Send message"
              testID="button-send-message"
            >
              {sending ? <ActivityIndicator size="small" color="#fff" /> : <Feather name="send" size={18} color="#fff" />}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]} testID="screen-messaging">
      <View style={[styles.header, { paddingTop: isWeb ? 67 : insets.top + 4, borderBottomColor: colors.border }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} accessibilityLabel="Back" testID="button-back">
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Messages</Text>
        <RefreshButton onPress={() => refetchThreads()} refreshing={threadsRefetching} testID="button-refresh-threads" />
      </View>
      {threadsLoading ? (
        <View style={styles.loading}><ActivityIndicator color={colors.primary} /></View>
      ) : (
        <FlatList
          data={threads || []}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.threadCard, { borderBottomColor: colors.border }]}
              onPress={() => setSelectedThread(item.id)}
              testID={`row-thread-${item.id}`}
            >
              <View style={[styles.threadAvatar, { backgroundColor: colors.accent }]}>
                <Feather name="message-circle" size={20} color={colors.primary} />
              </View>
              <View style={styles.threadInfo}>
                <Text style={[styles.threadName, { color: colors.foreground }]}>
                  {threadTitle(item, "Direct Message")}
                </Text>
                <Text style={[styles.threadLast, { color: colors.mutedForeground }]} numberOfLines={1}>
                  {item.lastMessage}
                </Text>
              </View>
              {item.unreadCount > 0 && (
                <View style={[styles.unreadBadge, { backgroundColor: colors.primary }]}>
                  <Text style={styles.unreadText}>{item.unreadCount}</Text>
                </View>
              )}
            </TouchableOpacity>
          )}
          contentContainerStyle={{ paddingBottom: isWeb ? 34 : insets.bottom + 20 }}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={threadsRefetching} onRefresh={refetchThreads} />}
          ListEmptyComponent={threadsError ? (
            <ErrorState error={threadsError} onRetry={() => refetchThreads()} testID="error-threads" />
          ) : (
            <View style={styles.emptyState}>
              <Feather name="message-square" size={40} color={colors.mutedForeground} />
              <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No messages yet</Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1 },
  backBtn: { padding: 8, marginLeft: -8 },
  headerTitle: { fontSize: 18, fontWeight: "700" as const, fontFamily: "Inter_700Bold", flex: 1, textAlign: "center" as const },
  threadCard: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, gap: 14 },
  threadAvatar: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  threadInfo: { flex: 1 },
  threadName: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  threadLast: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
  unreadBadge: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  unreadText: { color: "#fff", fontSize: 12, fontFamily: "Inter_700Bold" },
  msgList: { paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  msgRow: { flexDirection: "row" },
  msgRowLeft: { justifyContent: "flex-start" },
  msgRowRight: { justifyContent: "flex-end" },
  msgBubble: { maxWidth: "75%", borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10 },
  msgText: { fontSize: 15, fontFamily: "Inter_400Regular", lineHeight: 22 },
  inputBar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingTop: 10, borderTopWidth: 1, gap: 10 },
  inputField: { flex: 1, height: 44, borderRadius: 14, paddingHorizontal: 14, fontSize: 15, borderWidth: 1, fontFamily: "Inter_400Regular" },
  sendBtn: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  emptyState: { alignItems: "center", paddingTop: 80, gap: 12 },
  emptyText: { fontSize: 16, fontFamily: "Inter_400Regular" },
});
