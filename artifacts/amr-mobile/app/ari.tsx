import Feather from "@expo/vector-icons/Feather";
import { useLocalSearchParams } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AriProse } from "@/components/AriProse";
import { Screen, fonts } from "@/components/ui";
import { useColors } from "@/hooks/useColors";
import { streamAriChat, type AriTurn } from "@/lib/api";
import { parseAriAnswer } from "@/lib/ariFormat";

interface Message {
  id: string;
  role: "user" | "ari";
  text: string;
  streaming?: boolean;
  error?: string;
}

/**
 * Ari answers in Markdown prose with structured markers for sections, steps,
 * verified claims and sources. `parseAriAnswer` accepts the JSON-line form and
 * the looser label form the model sometimes writes.
 */
function AriText({ text, streaming }: { text: string; streaming?: boolean }) {
  const c = useColors();
  const { blocks, trailing } = useMemo(() => parseAriAnswer(text, { streaming }), [text, streaming]);
  const prose = { color: c.foreground, mutedColor: c.mutedForeground, linkColor: c.primary, fontSize: 14 };
  return (
    <View style={{ gap: 8 }}>
      {blocks.map((block, i) => {
        if (block.type === "section") return <Text key={i} style={[styles.ariSection, { color: c.primary }]}>{block.title}</Text>;
        if (block.type === "step") {
          return (
            <View key={i} style={styles.ariRow}>
              <Text style={[styles.ariStep, { color: c.primary }]}>{block.stepNumber ?? "•"}</Text>
              <View style={{ flex: 1 }}>{block.content ? <AriProse text={block.content} {...prose} /> : null}</View>
            </View>
          );
        }
        if (block.type === "claim") {
          return (
            <View key={i} style={[styles.ariClaim, { borderLeftColor: c.primary }]}>
              <AriProse inline text={block.content} {...prose} />
              {block.source ? <Text style={[styles.ariCite, { color: c.mutedForeground }]}>Verified against {block.source}</Text> : null}
            </View>
          );
        }
        if (block.type === "citation") {
          return (
            <View key={i}>
              <AriProse inline text={`Source: ${block.source ?? ""}${block.content ? ` (${block.content})` : ""}${block.title ? ` ${block.title}` : ""}`} {...prose} color={c.mutedForeground} fontSize={12} />
            </View>
          );
        }
        return <AriProse key={i} text={block.content} {...prose} />;
      })}
      {trailing.trim() ? <Text style={[styles.ariBody, { color: c.foreground }]}>{trailing}</Text> : null}
    </View>
  );
}

export default function AriScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { prompt } = useLocalSearchParams<{ prompt?: string }>();
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState(typeof prompt === "string" ? prompt : "");
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const abortRef = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  // Follow the answer only while the reader is at the bottom of the thread.
  const pinned = useRef(true);

  // Leaving the screen cancels the request instead of streaming into nothing.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      abortRef.current?.abort();
    };
  }, []);

  function stop() {
    abortRef.current?.abort();
  }

  async function send() {
    const query = draft.trim();
    if (!query || busy) return;
    setDraft("");
    setBusy(true);
    pinned.current = true;
    const ariId = `${Date.now()}-ari`;
    // Earlier completed turns go with the question so follow-ups have context.
    const history: AriTurn[] = messages
      .filter((m) => m.text.trim() && !m.streaming && !m.error)
      .slice(-10)
      .map((m) => ({ role: m.role === "user" ? "user" : "assistant", text: m.text }));
    setMessages((prev) => [...prev, { id: `${Date.now()}-user`, role: "user", text: query }, { id: ariId, role: "ari", text: "", streaming: true }]);
    const update = (fn: (m: Message) => Message) => {
      if (mounted.current) setMessages((prev) => prev.map((m) => (m.id === ariId ? fn(m) : m)));
    };

    // Tokens arrive far faster than the screen needs to repaint: collect them
    // and write to state at most every 50 ms.
    let pending = "";
    let timer: ReturnType<typeof setTimeout> | null = null;
    const flush = () => {
      timer = null;
      if (!pending) return;
      const chunk = pending;
      pending = "";
      update((m) => ({ ...m, text: m.text + chunk }));
    };

    const controller = new AbortController();
    abortRef.current = controller;
    const result = await streamAriChat(query, {
      history,
      signal: controller.signal,
      onDelta: (delta) => {
        pending += delta;
        if (!timer) timer = setTimeout(flush, 50);
      },
    });
    if (timer) clearTimeout(timer);
    flush();
    if (abortRef.current === controller) abortRef.current = null;

    if (result.status === "done") update((m) => ({ ...m, streaming: false }));
    else if (result.status === "aborted") update((m) => ({ ...m, streaming: false, error: "Stopped before Ari finished. This answer is incomplete." }));
    else if (result.status === "interrupted") update((m) => ({ ...m, streaming: false, error: "The connection dropped before Ari finished. This answer is incomplete; ask again." }));
    else update((m) => ({ ...m, streaming: false, error: result.message }));
    if (mounted.current) setBusy(false);
  }

  return (
    <Screen
      back
      title="Ask Ari"
      subtitle="Stewardship questions, no patient identifiers"
      scroll={false}
      testID="screen-ari"
      footer={
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={0}>
          <View style={[styles.composer, { backgroundColor: c.card, borderTopColor: c.border, paddingBottom: insets.bottom + 10 }]}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Ask about dosing, spectrum, duration or de-escalation"
              placeholderTextColor={c.mutedForeground}
              multiline
              style={[styles.input, { backgroundColor: c.input, color: c.foreground, borderColor: c.border }]}
              testID="input-ari"
            />
            {busy ? (
              <Pressable onPress={stop} style={[styles.send, { backgroundColor: c.destructive }]} accessibilityRole="button" accessibilityLabel="Stop the answer" testID="button-ari-stop">
                <Feather name="square" size={16} color={c.destructiveForeground} />
              </Pressable>
            ) : (
              <Pressable onPress={send} disabled={!draft.trim()} style={[styles.send, { backgroundColor: c.primary, opacity: !draft.trim() ? 0.5 : 1 }]} accessibilityRole="button" accessibilityLabel="Send" testID="button-ari-send">
                <Feather name="send" size={18} color={c.primaryForeground} />
              </Pressable>
            )}
          </View>
        </KeyboardAvoidingView>
      }
    >
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.thread}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={100}
        onScroll={(e) => {
          const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
          pinned.current = contentSize.height - layoutMeasurement.height - contentOffset.y < 80;
        }}
        onContentSizeChange={() => {
          // One un-animated jump per layout change, not an animation per token.
          if (pinned.current) scrollRef.current?.scrollToEnd({ animated: false });
        }}
      >
        {messages.length === 0 ? (
          <View style={[styles.hint, { backgroundColor: c.card, borderColor: c.cardBorder }]}>
            <Text style={[styles.hintTitle, { color: c.foreground }]}>Ari knows the stewardship knowledge base</Text>
            <Text style={[styles.hintBody, { color: c.mutedForeground }]}>
              Try: "When can I switch IV ceftriaxone to oral therapy in community-acquired pneumonia?" or "Which beta-lactams are safe after a penicillin rash?" Keep names and record numbers out of the question.
            </Text>
          </View>
        ) : null}
        {messages.map((m) => (
          <View
            key={m.id}
            style={[
              styles.bubble,
              m.role === "user"
                ? { alignSelf: "flex-end", backgroundColor: c.primary }
                : { alignSelf: "stretch", backgroundColor: c.card, borderColor: c.cardBorder, borderWidth: 1 },
            ]}
            testID={`message-${m.role}`}
          >
            {m.role === "user" ? (
              <Text style={[styles.userText, { color: c.primaryForeground }]}>{m.text}</Text>
            ) : m.text ? (
              <AriText text={m.text} streaming={m.streaming} />
            ) : m.streaming ? (
              <Text style={[styles.ariBody, { color: c.mutedForeground }]}>Ari is thinking…</Text>
            ) : null}
            {m.error ? (
              <Text style={[styles.error, { color: c.bad }]} testID="text-ari-error">
                {m.error}
              </Text>
            ) : null}
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  thread: { padding: 16, gap: 10, paddingBottom: 24 },
  hint: { borderWidth: 1, borderRadius: 14, padding: 16, gap: 6 },
  hintTitle: { fontSize: 15, fontFamily: fonts.semibold },
  hintBody: { fontSize: 13, fontFamily: fonts.regular, lineHeight: 19 },
  bubble: { maxWidth: "92%", borderRadius: 16, padding: 12 },
  userText: { fontSize: 15, fontFamily: fonts.regular, lineHeight: 21 },
  ariBody: { fontSize: 14, fontFamily: fonts.regular, lineHeight: 21 },
  ariSection: { fontSize: 12, fontFamily: fonts.semibold, textTransform: "uppercase", letterSpacing: 0.8, marginTop: 6 },
  ariRow: { flexDirection: "row", gap: 10 },
  ariStep: { fontSize: 14, fontFamily: fonts.semibold, minWidth: 16 },
  ariClaim: { borderLeftWidth: 3, paddingLeft: 10, gap: 2 },
  ariCite: { fontSize: 12, fontFamily: fonts.regular, fontStyle: "italic" },
  error: { fontSize: 13, fontFamily: fonts.medium, marginTop: 6 },
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 8, padding: 12, borderTopWidth: 1 },
  input: { flex: 1, minHeight: 44, maxHeight: 120, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, fontFamily: fonts.regular },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
});
