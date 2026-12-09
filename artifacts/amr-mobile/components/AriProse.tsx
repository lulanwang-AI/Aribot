import React, { memo, useMemo } from "react";
import { Linking, Platform, StyleSheet, Text, View } from "react-native";

import { parseInline, parseProse, type InlineSpan } from "@/lib/ariFormat";

interface Props {
  text: string;
  color: string;
  mutedColor: string;
  linkColor: string;
  fontSize?: number;
  /** Render one run of inline text without block structure (claims, steps, sources). */
  inline?: boolean;
}

function openLink(href: string) {
  Linking.openURL(href).catch(() => {});
}

function Spans({ spans, linkColor }: { spans: InlineSpan[]; linkColor: string }) {
  return (
    <>
      {spans.map((span, i) => {
        if (span.href) {
          const href = span.href;
          return (
            <Text key={i} style={[styles.link, { color: linkColor }, span.bold && styles.bold]} onPress={() => openLink(href)} accessibilityRole="link">
              {span.text}
            </Text>
          );
        }
        if (!span.bold && !span.italic && !span.code) return span.text;
        return (
          <Text key={i} style={[span.bold && styles.bold, span.italic && styles.italic, span.code && styles.code]}>
            {span.text}
          </Text>
        );
      })}
    </>
  );
}

/** Markdown prose from an Ari answer: headings, lists, quotes, emphasis and links. */
export const AriProse = memo(function AriProse({ text, color, mutedColor, linkColor, fontSize = 15, inline }: Props) {
  const base = { color, fontSize, lineHeight: Math.round(fontSize * 1.47) };
  const lines = useMemo(() => (inline ? null : parseProse(text)), [text, inline]);
  const inlineSpans = useMemo(() => (inline ? parseInline(text) : null), [text, inline]);

  if (inlineSpans) {
    return (
      <Text style={[styles.body, base]}>
        <Spans spans={inlineSpans} linkColor={linkColor} />
      </Text>
    );
  }

  return (
    <View style={styles.block}>
      {(lines ?? []).map((line, i) => {
        if (line.kind === "rule") return <View key={i} style={[styles.rule, { backgroundColor: mutedColor }]} />;
        if (line.kind === "heading") {
          const size = fontSize + (line.level === 1 ? 4 : line.level === 2 ? 2 : 1);
          return (
            <Text key={i} style={[styles.heading, { color, fontSize: size, lineHeight: Math.round(size * 1.35) }]} accessibilityRole="header">
              <Spans spans={line.spans} linkColor={linkColor} />
            </Text>
          );
        }
        if (line.kind === "bullet") {
          return (
            <View key={i} style={[styles.row, { paddingLeft: line.level ? 16 : 0 }]}>
              <Text style={[styles.body, base, styles.marker, { color: mutedColor }]}>{line.marker}</Text>
              <Text style={[styles.body, base, styles.flex]}>
                <Spans spans={line.spans} linkColor={linkColor} />
              </Text>
            </View>
          );
        }
        if (line.kind === "quote") {
          return (
            <View key={i} style={[styles.quote, { borderLeftColor: mutedColor }]}>
              <Text style={[styles.body, base, { color: mutedColor }]}>
                <Spans spans={line.spans} linkColor={linkColor} />
              </Text>
            </View>
          );
        }
        return (
          <Text key={i} style={[styles.body, base]}>
            <Spans spans={line.spans} linkColor={linkColor} />
          </Text>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  block: { gap: 6 },
  body: { fontFamily: "Inter_400Regular" },
  bold: { fontFamily: "Inter_700Bold", fontWeight: "700" },
  italic: { fontStyle: "italic" },
  code: { fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }) },
  link: { textDecorationLine: "underline" },
  heading: { fontFamily: "Inter_700Bold", fontWeight: "700", marginTop: 4 },
  row: { flexDirection: "row", gap: 8 },
  marker: { minWidth: 14 },
  flex: { flex: 1 },
  quote: { borderLeftWidth: 3, paddingLeft: 10 },
  rule: { height: StyleSheet.hairlineWidth, opacity: 0.6, marginVertical: 4 },
});
