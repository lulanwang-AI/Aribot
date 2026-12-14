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
import {
  ShieldCheck,
  Languages,
  UserCheck,
  BookOpen,
  Keyboard,
  Mic,
  Upload,
  Telescope,
  Sparkles,
} from "lucide-react";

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

  if (messages.length === 0) {
    return <EmptyState product={product} />;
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
      className="flex flex-col gap-6 px-4 py-6 sm:px-6"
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
        <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
          You
        </div>
        <div
          className={cn(
            "max-w-[85ch] rounded-lg border border-border bg-muted px-4 py-3 text-sm leading-relaxed text-foreground"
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
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
        <span className="uppercase tracking-wider">Ari</span>
        {message.kind !== "report" &&
          message.meta?.capabilities.map((id) => {
            const Icon = getCapabilityIcon(id);
            return (
              <span
                key={id}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/40 px-2 py-0.5 text-foreground"
                data-testid={`chip-answer-skill-${id}`}
              >
                <Icon className="h-3 w-3 text-primary" aria-hidden />
                {getCapability(id).displayName}
              </span>
            );
          })}
        {message.kind !== "report" && message.meta?.inferred && (
          <span
            className="inline-flex items-center gap-1"
            title="Ari chose this skill from your question"
          >
            <Sparkles className="h-3 w-3" aria-hidden />
            chosen by Ari
          </span>
        )}
      </div>
      <div className="w-full text-sm leading-relaxed text-foreground">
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

function EmptyState({ product }: { product: AriProduct }) {
  const capability = useAriStore((s) => s.capability);
  const toggleCapability = useAriStore((s) => s.toggleCapability);
  const setDraft = useAriStore((s) => s.setDraft);
  const mode = useAriStore((s) => s.mode);
  const amr = product === "amr";

  // Describes what this surface actually does. Compliance postures and corpus
  // sizes are claims about a deployment, not properties of the software, so
  // they are not asserted here.
  const trustBadges = amr
    ? [
        { icon: BookOpen, label: "Primary-source citations" },
        { icon: ShieldCheck, label: "Unconfirmed references flagged" },
        { icon: UserCheck, label: "Licensed clinicians only" },
        { icon: Languages, label: "Adjunct to the engine" },
      ]
    : [
        { icon: BookOpen, label: "Primary-source citations" },
        { icon: ShieldCheck, label: "Unconfirmed references flagged" },
        { icon: Telescope, label: "Background reviews" },
        { icon: UserCheck, label: "Licensed clinicians only" },
      ];
  const inputModes = [
    { icon: Keyboard, label: "Type" },
    { icon: Mic, label: "Speak" },
    { icon: Upload, label: "Upload" },
  ];
  const skills = capabilitiesFor(product);
  const selected =
    capability && skills.some((c) => c.id === capability)
      ? getCapability(capability)
      : null;

  return (
    <div
      className="flex h-full items-center justify-center px-6 py-6"
      data-testid="state-ari-empty"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-5 text-center">
        <div className="flex flex-col items-center gap-2">
          <h2
            className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl"
            data-testid="text-ask-sy-headline"
          >
            Ask Ari
          </h2>
          <p className="max-w-lg text-sm text-muted-foreground">
            {amr
              ? "Interrogate a recommendation, check a dose, or work through an isolate. The regimen, dose and duration still come from the stewardship engine so they stay reproducible."
              : "Ask a clinical question. Ari gives a quick take straight away, then reads the guidelines and the literature and replaces it with a sourced answer."}
          </p>
        </div>

        <div
          className="flex flex-wrap items-center justify-center gap-2"
          data-testid="region-trust-badges"
        >
          {trustBadges.map(({ icon: Icon, label }) => (
            <span
              key={label}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-foreground"
              data-testid={`badge-trust-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
            >
              <Icon className="h-3.5 w-3.5 text-primary" />
              {label}
            </span>
          ))}
        </div>

        {mode !== "er" && (
          <div className="w-full" data-testid="region-ari-skills">
            <div className="mb-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              Pick a skill, or just ask and Ari will choose
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {skills.map((cap) => {
                const Icon = getCapabilityIcon(cap.id);
                const active = cap.id === capability;
                return (
                  <button
                    key={cap.id}
                    type="button"
                    onClick={() => toggleCapability(cap.id)}
                    aria-pressed={active}
                    className={cn(
                      "flex items-start gap-2 rounded-lg border bg-card px-3 py-2 text-left transition-colors hover:border-primary/40 hover:bg-primary/5",
                      active ? "border-primary ring-1 ring-primary" : "border-border"
                    )}
                    data-testid={`button-skill-${cap.id}`}
                  >
                    <Icon
                      className={cn(
                        "mt-0.5 h-4 w-4 shrink-0",
                        active ? "text-primary" : "text-muted-foreground"
                      )}
                      aria-hidden
                    />
                    <span className="min-w-0">
                      <span className="block text-xs font-medium text-foreground">
                        {cap.displayName}
                      </span>
                      <span className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                        {cap.shortDescription}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            {selected && selected.exampleQueries.length > 0 && (
              <div
                className="mt-3 flex flex-col items-center gap-1.5"
                data-testid="region-ari-examples"
              >
                {selected.exampleQueries.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setDraft(q)}
                    className="max-w-full rounded-md border border-dashed border-border px-3 py-1.5 text-left text-xs text-muted-foreground hover:border-primary/40 hover:text-foreground"
                    data-testid="button-ari-example"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <p
          className="max-w-xl text-xs leading-relaxed text-muted-foreground"
          data-testid="text-evidence-stats"
        >
          In verified mode Ari retrieves from PubMed and the current society
          guidelines before it states a clinical fact, and marks any reference
          it did not retrieve. In rapid mode it answers from the model alone
          and says so.
        </p>

        <div
          className="flex items-center gap-3 text-xs text-muted-foreground"
          data-testid="region-input-modes"
        >
          {inputModes.map(({ icon: Icon, label }, i) => (
            <span key={label} className="inline-flex items-center gap-3">
              <span
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-foreground"
                data-testid={`hint-input-${label.toLowerCase()}`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </span>
              {i < inputModes.length - 1 && (
                <span aria-hidden="true" className="text-muted-foreground/50">
                  ·
                </span>
              )}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

