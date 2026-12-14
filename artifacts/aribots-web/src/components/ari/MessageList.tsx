import { useEffect, useRef } from "react";
import {
  capabilitiesFor,
  getCapability,
  type AriCapabilityId,
  type AriProduct,
  type AriReviewKind,
} from "@shared/ari/capabilities";
import { getCapabilityIcon } from "@/lib/capabilityIcons";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { AriMessage } from "@/components/ari/AriMessage";
import { useAriStore, type AriMessage as AriMessageType } from "@/stores/ariStore";

interface MessageListProps {
  messages: AriMessageType[];
  streaming: boolean;
  /** Which product's skills the empty state offers. */
  product?: AriProduct;
  onFollowup?: (question: string) => void;
  onRetry?: (assistantId: string) => void;
  onReview?: (assistantId: string, kind: AriReviewKind) => void;
  reviewKindsFor?: (capability: AriCapabilityId | null | undefined) => AriReviewKind[];
}

export function MessageList({
  messages,
  streaming,
  product = "amr",
  onFollowup,
  onRetry,
  onReview,
  reviewKindsFor,
}: MessageListProps) {
  const endRef = useRef<HTMLDivElement | null>(null);
  const scrollerRef = useRef<HTMLElement | null>(null);
  const pinnedRef = useRef(true);
  const mode = useAriStore((s) => s.mode);
  const tabId = useAriStore((s) => s.activeTabId);
  const count = messages.length;

  // Follow the answer as it arrives, unless the clinician has scrolled up to
  // read something. A finished background review must not yank the page away
  // from what they are reading either.
  useEffect(() => {
    const scroller = endRef.current?.closest<HTMLElement>(
      '[data-testid="region-ari-conversation"]'
    );
    scrollerRef.current = scroller || null;
    if (!scroller) return;
    const onScroll = () => {
      pinnedRef.current =
        scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 160;
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => scroller.removeEventListener("scroll", onScroll);
  }, [count === 0]);

  // A new question, or a change of conversation, always jumps to the end.
  const lastUserId = [...messages].reverse().find((m) => m.role === "user")?.id;
  useEffect(() => {
    pinnedRef.current = true;
    endRef.current?.scrollIntoView({ behavior: "auto", block: "end" });
  }, [tabId, lastUserId]);

  useEffect(() => {
    if (!pinnedRef.current) return;
    endRef.current?.scrollIntoView({
      behavior: streaming ? "auto" : "smooth",
      block: "end",
    });
  }, [messages, streaming]);

  // The page draws its own start screen around the question box.
  if (messages.length === 0) {
    return null;
  }

  // Follow-up suggestions belong to the newest answer of the conversation.
  let lastAnswerId: string | undefined;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i].role === "assistant" && messages[i].kind !== "report") {
      lastAnswerId = messages[i].id;
      break;
    }
    if (messages[i].role === "user") break;
  }

  return (
    <div
      className="flex flex-col gap-7 px-4 pb-8 pt-4"
      data-testid="list-ari-messages"
    >
      <AnimatePresence initial={false}>
        {messages.map((m) => (
          <MessageBubble
            key={m.id}
            message={m}
            mode={mode}
            // A message knows whether it is still arriving. Older saved
            // messages carry no status and are complete.
            streaming={m.status === "streaming"}
            isLast={m.id === lastAnswerId}
            onFollowup={streaming ? undefined : onFollowup}
            onRetry={onRetry && !streaming ? () => onRetry(m.id) : undefined}
            onReview={onReview ? (kind) => onReview(m.id, kind) : undefined}
            reviewKinds={reviewKindsFor?.(m.meta?.capability)}
          />
        ))}
      </AnimatePresence>
      <div ref={endRef} aria-hidden="true" />
    </div>
  );
}

function MessageBubble({
  message,
  mode,
  streaming,
  isLast,
  onFollowup,
  onRetry,
  onReview,
  reviewKinds,
}: {
  message: AriMessageType;
  mode: "ari" | "er";
  streaming: boolean;
  isLast: boolean;
  onFollowup?: (question: string) => void;
  onRetry?: () => void;
  onReview?: (kind: AriReviewKind) => void;
  reviewKinds?: AriReviewKind[];
}) {
  const isUser = message.role === "user";

  // User messages stay as a compact right-aligned bubble. Assistant
  // responses render flat across the full content column - no bubble, no
  // border - so long answers read like a document instead of a chat reply.
  if (isUser) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: "easeOut" }}
        className="flex flex-col items-end gap-1"
        data-testid={`message-user-${message.id}`}
      >
        <div
          className={cn(
            "max-w-[85%] rounded-2xl bg-muted px-4 py-2.5 text-[15px] leading-relaxed text-foreground"
          )}
        >
          <pre className="whitespace-pre-wrap break-words font-sans">
            {message.content}
          </pre>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className="flex w-full flex-col gap-1"
      data-testid={`message-assistant-${message.id}`}
    >
      {message.kind !== "report" && (message.meta?.capabilities.length ?? 0) > 0 && (
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted-foreground">
          {message.meta?.capabilities.map((id) => {
            const Icon = getCapabilityIcon(id);
            return (
              <span
                key={id}
                className="inline-flex items-center gap-1"
                title={
                  message.meta?.inferred
                    ? "Ari chose this skill from your question"
                    : "The skill you pinned"
                }
                data-testid={`chip-answer-skill-${id}`}
              >
                <Icon className="h-3 w-3" aria-hidden />
                {getCapability(id).displayName}
              </span>
            );
          })}
        </div>
      )}
      <div className="w-full text-[15px] leading-relaxed text-foreground">
        <AriMessage
          text={message.content}
          mode={message.mode || mode}
          streaming={streaming}
          message={message}
          isLast={isLast}
          onFollowup={onFollowup}
          onRetry={onRetry}
          onReview={onReview}
          reviewKinds={reviewKinds}
        />
      </div>
    </motion.div>
  );
}

/** The line above an empty question box. */
export function ChatGreeting({ product }: { product: AriProduct }) {
  const mode = useAriStore((s) => s.mode);
  return (
    <div className="px-2 pb-6 text-center" data-testid="state-ari-empty">
      <h2
        className="ari-greeting text-[28px] font-normal leading-tight tracking-tight text-foreground sm:text-[34px]"
        data-testid="text-ask-sy-headline"
      >
        {mode === "er"
          ? "What do you need right now?"
          : product === "amr"
            ? "What would you like to check?"
            : "What's the clinical question?"}
      </h2>
    </div>
  );
}

/**
 * Skills offered under an empty question box. Choosing one pins it and shows a
 * few questions it is good at. Ari picks a skill itself when none is pinned.
 */
export function SkillChips({ product }: { product: AriProduct }) {
  const capability = useAriStore((s) => s.capability);
  const toggleCapability = useAriStore((s) => s.toggleCapability);
  const setDraft = useAriStore((s) => s.setDraft);
  const mode = useAriStore((s) => s.mode);
  if (mode === "er") return null;

  const skills = capabilitiesFor(product);
  const selected =
    capability && skills.some((c) => c.id === capability)
      ? getCapability(capability)
      : null;

  return (
    <div className="px-1 pt-5" data-testid="region-ari-skills">
      <div className="flex flex-wrap justify-center gap-1.5">
        {skills.map((cap) => {
          const Icon = getCapabilityIcon(cap.id);
          const active = cap.id === capability;
          return (
            <button
              key={cap.id}
              type="button"
              onClick={() => toggleCapability(cap.id)}
              aria-pressed={active}
              title={cap.shortDescription}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors",
                active
                  ? "border-foreground/20 bg-muted font-medium text-foreground"
                  : "border-border bg-background text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              )}
              data-testid={`button-skill-${cap.id}`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden />
              {cap.displayName}
            </button>
          );
        })}
      </div>
      {selected && selected.exampleQueries.length > 0 && (
        <ul
          className="mx-auto mt-4 max-w-2xl divide-y divide-border overflow-hidden rounded-xl border border-border bg-background"
          data-testid="region-ari-examples"
        >
          {selected.exampleQueries.map((q) => (
            <li key={q}>
              <button
                type="button"
                onClick={() => setDraft(q)}
                className="block w-full px-4 py-2.5 text-left text-[13px] leading-snug text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                data-testid="button-ari-example"
              >
                {q}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
