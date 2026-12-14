import { z } from "zod";
import { ACTIVE_CAPABILITY_IDS, ARI_REVIEW_KINDS } from "./capabilities";

const AttachmentSchema = z.object({
  type: z.enum(["image", "pdf", "document"]),
  mediaType: z.string(),
  data: z.string(),
  filename: z.string(),
});

const HistorySchema = z
  .array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().max(60000) }))
  .max(40);

export const AriRequestSchema = z.object({
  mode: z.enum(["ari", "er"]),
  // Capability is optional. When omitted the harness infers the closest one
  // from the question. ACTIVE_CAPABILITY_IDS is a `const` tuple, so z.enum
  // preserves the precise capability id union.
  capability: z.enum(ACTIVE_CAPABILITY_IDS).nullable().optional(),
  // Further capabilities the clinician pinned; their skills and sources load
  // alongside the primary one.
  additionalCapabilities: z.array(z.enum(ACTIVE_CAPABILITY_IDS)).max(4).optional(),
  // Which product's capability set to infer from when none is chosen.
  product: z.enum(["aribots", "amr"]).optional(),
  query: z.string().min(1).max(8000),
  attachments: z.array(AttachmentSchema).optional(),
  // Earlier turns of this conversation, oldest first. The server keeps no
  // conversation state, so follow-up questions depend on this.
  history: HistorySchema.optional(),
  // 2 = the client understands the event stream (quick take, tool activity,
  // evidence, background reviews). Absent = plain text deltas only, which is
  // what older clients and the mobile apps expect.
  clientProtocol: z.number().int().optional(),
  // true = the closing `done` event carries each lane's model, stop reason and
  // token counts. Used by the evaluation runner; ordinary clients leave it off.
  includeStats: z.boolean().optional(),
});

export type AriRequest = z.infer<typeof AriRequestSchema>;
export type AriAttachment = NonNullable<AriRequest["attachments"]>[number];

export const AriReviewSchema = z.object({
  kind: z.enum(ARI_REVIEW_KINDS),
  title: z.string().min(1).max(120),
  brief: z.string().min(1).max(8000),
  capability: z.enum(ACTIVE_CAPABILITY_IDS).nullable().optional(),
  product: z.enum(["aribots", "amr"]).optional(),
  history: HistorySchema.optional(),
});

export type AriReviewRequest = z.infer<typeof AriReviewSchema>;
