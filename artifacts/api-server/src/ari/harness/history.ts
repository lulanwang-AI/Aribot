// Conversation history and attachments, as the client sends them. Pure helpers.

export interface HistoryTurn {
  role: "user" | "assistant";
  content: string;
}

const MAX_HISTORY_TURNS = 12;
const MAX_HISTORY_CHARS = 8000;

/**
 * Clean the conversation the client sent: bound its size, drop the follow-up
 * suggestion lines, and make the roles alternate the way the API requires.
 */
export function normaliseHistory(input: unknown): HistoryTurn[] {
  if (!Array.isArray(input)) return [];
  const turns: HistoryTurn[] = [];
  for (const raw of input.slice(-MAX_HISTORY_TURNS)) {
    const role = (raw as any)?.role;
    const text = (raw as any)?.text ?? (raw as any)?.content;
    if ((role !== "user" && role !== "assistant") || typeof text !== "string") continue;
    const content = text
      .split("\n")
      .filter((line) => !line.trim().startsWith('{"ari_followups"'))
      .join("\n")
      .trim()
      .slice(0, MAX_HISTORY_CHARS);
    if (!content) continue;
    const last = turns[turns.length - 1];
    if (last && last.role === role) last.content += `\n\n${content}`;
    else turns.push({ role, content });
  }
  // The new question is appended as the next user turn, so the history must
  // open with the user and end on the assistant.
  while (turns.length && turns[0].role !== "user") turns.shift();
  while (turns.length && turns[turns.length - 1].role !== "assistant") turns.pop();
  return turns;
}

export interface AttachmentInput {
  type: "image" | "pdf" | "document";
  mediaType: string;
  data: string;
  filename: string;
}

export function attachmentBlocks(attachments: AttachmentInput[] | undefined): any[] {
  return (attachments || []).map((a) => {
    if (a.type === "image") {
      return { type: "image", source: { type: "base64", media_type: a.mediaType, data: a.data } };
    }
    if (a.type === "pdf" || a.mediaType === "application/pdf") {
      return {
        type: "document",
        source: { type: "base64", media_type: "application/pdf", data: a.data },
        title: a.filename,
      };
    }
    return { type: "text", text: `Attached document: ${a.filename}\n\n${a.data}` };
  });
}
