/**
 * Turns an Ari answer into blocks the apps can render.
 *
 * The prompt asks the model for Markdown prose with single-line JSON markers
 * ({"ari_section": ...}, {"ari_claim": ...}, {"ari_citation": ...},
 * {"ari_step": ...}). In practice the model also wraps a marker in a code
 * fence, or writes it as a plain label ("ari_claim: ..."), so both forms are
 * accepted. Nothing here depends on React, which keeps it testable.
 */

export interface AriBlock {
  type: "section" | "claim" | "step" | "citation" | "text";
  /** Section title, or the source of a claim or citation. */
  title?: string;
  source?: string;
  content: string;
  stepNumber?: number;
}

export interface InlineSpan {
  text: string;
  bold?: boolean;
  italic?: boolean;
  code?: boolean;
  href?: string;
}

export interface ProseLine {
  kind: "heading" | "bullet" | "quote" | "paragraph" | "rule";
  /** Heading level, or the marker of a list item ("•" or "1."). */
  level?: number;
  marker?: string;
  spans: InlineSpan[];
}

const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v : undefined);

function humanise(id: string): string {
  const words = id.replace(/[_-]+/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : id;
}

function fromJson(line: string, sectionTitle: (id: string) => string): AriBlock | null {
  if (!line.startsWith("{") || !line.endsWith("}")) return null;
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(line);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  if (typeof parsed.ari_section === "string") return { type: "section", title: sectionTitle(parsed.ari_section), content: "" };
  if (typeof parsed.ari_claim === "string") return { type: "claim", content: parsed.ari_claim, source: str(parsed.verification_source) };
  if (typeof parsed.ari_citation === "string") {
    return { type: "citation", source: parsed.ari_citation, title: str(parsed.doi_or_url), content: str(parsed.evidence_class) ?? "" };
  }
  if (typeof parsed.ari_step === "number") {
    const detail = [str(parsed.description), str(parsed.partial_results)].filter(Boolean).join("\n");
    return { type: "step", stepNumber: parsed.ari_step, content: detail };
  }
  return null;
}

// Accepts "ari_claim: x", "**ari_step 4**", "> **ari_claim:** x" and
// "ari_citation (PubMed): x".
const LABEL = /^(?:>\s*)?(?:[-*]\s+)?\**\s*ari_(section|claim|citation|step)\s*(\d+)?\s*(?:\([^)]*\))?\s*:?\s*\**\s*:?\s*(.*)$/i;

/** "ari_claim: text", "**ari_step 4**" and similar label forms. */
function fromLabel(line: string, sectionTitle: (id: string) => string): AriBlock | null {
  const m = LABEL.exec(line);
  if (!m) return null;
  const kind = m[1].toLowerCase();
  const rest = m[3].replace(/\*+$/, "").trim();
  if (kind === "section") return rest ? { type: "section", title: sectionTitle(rest.replace(/^["']|["']$/g, "")), content: "" } : null;
  if (kind === "claim") return rest ? { type: "claim", content: rest } : null;
  if (kind === "citation") return rest ? { type: "citation", source: rest, content: "" } : null;
  return { type: "step", stepNumber: m[2] ? Number(m[2]) : undefined, content: rest };
}

const FENCE = /^(```|~~~)\s*[a-z]*\s*$/i;

/**
 * Parse an answer into ordered blocks. While streaming, the last line may be
 * half a marker, so it is returned separately as `trailing` and shown as
 * plain text until its newline arrives.
 */
export function parseAriAnswer(
  text: string,
  options: { streaming?: boolean; sectionTitle?: (id: string) => string } = {},
): { blocks: AriBlock[]; trailing: string } {
  const sectionTitle = options.sectionTitle ?? humanise;
  let body = text;
  let trailing = "";
  if (options.streaming) {
    const cut = text.lastIndexOf("\n");
    if (cut === -1) return { blocks: [], trailing: text };
    body = text.slice(0, cut);
    trailing = text.slice(cut + 1);
  }

  const blocks: AriBlock[] = [];
  let prose: string[] = [];
  const flush = () => {
    const joined = prose.join("\n").replace(/^\n+|\n+$/g, "");
    if (joined.trim()) blocks.push({ type: "text", content: joined });
    prose = [];
  };

  for (const raw of body.split("\n")) {
    const line = raw.trim();
    // A fence around a marker is noise. Prose rarely carries real code here.
    if (FENCE.test(line)) continue;
    const marker = fromJson(line, sectionTitle) ?? fromLabel(line, sectionTitle);
    if (marker) {
      flush();
      // "**ari_step 4**" on its own line is followed by its claim and
      // citation lines, so an empty step is only a numbered heading.
      blocks.push(marker);
      continue;
    }
    prose.push(raw.replace(/<\/?ari_[a-z]+[^>]*>/gi, ""));
  }
  flush();

  if (!options.streaming && blocks.length === 0 && text.trim()) blocks.push({ type: "text", content: text.trim() });
  // A marker that is still arriving would flash as raw JSON; hold it back.
  if (/^\s*(\{|```|~~~|\**\s*ari_)/.test(trailing)) trailing = "";
  return { blocks, trailing };
}

const INLINE = /(\*\*|__)(?=\S)([\s\S]+?)(?<=\S)\1|(\*|_)(?=\S)([^*_\n]+?)(?<=\S)\3|`([^`\n]+)`|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>)\]]+)/g;

/** Bold, italic, code, links and bare URLs. Anything else stays literal. */
export function parseInline(text: string): InlineSpan[] {
  const spans: InlineSpan[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    const at = m.index ?? 0;
    // A marker inside a word or number (snake_case, 2*3*4) is not emphasis.
    if (m[3] !== undefined && (/\w/.test(text[at - 1] ?? "") || /\w/.test(text[at + m[0].length] ?? ""))) continue;
    if (at > last) spans.push({ text: text.slice(last, at) });
    if (m[2] !== undefined) spans.push(...parseInline(m[2]).map((s) => ({ ...s, bold: true })));
    else if (m[4] !== undefined) spans.push({ text: m[4], italic: true });
    else if (m[5] !== undefined) spans.push({ text: m[5], code: true });
    else if (m[6] !== undefined) spans.push({ text: m[6], href: m[7] });
    else if (m[8] !== undefined) {
      const url = m[8].replace(/[.,;:!?]+$/, "");
      spans.push({ text: url, href: url });
      if (url.length < m[8].length) spans.push({ text: m[8].slice(url.length) });
    }
    last = at + m[0].length;
  }
  if (last < text.length) spans.push({ text: text.slice(last) });
  return spans;
}

/** Line-level Markdown: headings, lists, quotes, rules and paragraphs. */
export function parseProse(text: string): ProseLine[] {
  const lines: ProseLine[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length) lines.push({ kind: "paragraph", spans: parseInline(paragraph.join("\n")) });
    paragraph = [];
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    let m: RegExpExecArray | null;
    if (/^([-*_])(\s*\1){2,}$/.test(line)) { flush(); lines.push({ kind: "rule", spans: [] }); }
    else if ((m = /^(#{1,6})\s+(.*?)\s*#*$/.exec(line))) { flush(); lines.push({ kind: "heading", level: m[1].length, spans: parseInline(m[2]) }); }
    else if ((m = /^[-*+•]\s+(.*)$/.exec(line))) { flush(); lines.push({ kind: "bullet", marker: "•", level: raw.search(/\S/) >= 2 ? 1 : 0, spans: parseInline(m[1]) }); }
    else if ((m = /^(\d{1,3})[.)]\s+(.*)$/.exec(line))) { flush(); lines.push({ kind: "bullet", marker: `${m[1]}.`, level: raw.search(/\S/) >= 2 ? 1 : 0, spans: parseInline(m[2]) }); }
    else if ((m = /^>\s?(.*)$/.exec(line))) { flush(); lines.push({ kind: "quote", spans: parseInline(m[1]) }); }
    else paragraph.push(line);
  }
  flush();
  return lines;
}

/** The answer as plain sentences, for read-aloud and previews. */
export function toPlainText(text: string): string {
  const plain = (s: string) => parseProse(s).map((l) => l.spans.map((x) => x.text).join("")).filter(Boolean).join("\n");
  return parseAriAnswer(text).blocks
    .map((b) => (b.type === "section" ? b.title ?? "" : b.type === "citation" ? "" : plain(b.content)))
    .filter(Boolean)
    .join("\n");
}
