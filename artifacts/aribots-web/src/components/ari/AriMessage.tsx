import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ExternalLink,
  Copy as CopyIcon,
  Check,
  Loader2,
  XCircle,
  Activity,
  Volume2,
  Square as SquareIcon,
  RotateCcw,
  Telescope,
  Zap,
  CornerDownRight,
  CircleDashed,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ActivityTimeline } from "@/components/ari/ActivityTimeline";
import type {
  AriCitationStatus,
  AriMessage as AriMessageData,
} from "@/stores/ariStore";
import { speakText, stopActivePlayback, type TtsHandle } from "@/lib/ariVoice";
import { useToast } from "@/hooks/use-toast";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  parseAriStreamPartial,
  extractProseOnly,
  citationsOf,
  citationHref,
  type AriBlock,
  type AriCitationBlock,
  type AriClaimBlock,
  type AriSectionBlock,
  type AriStepBlock,
} from "@shared/ari/blocks";
import {
  ARI_CAPABILITIES,
  ARI_REVIEWS,
  isActiveCapability,
  type AriReviewKind,
} from "@shared/ari/capabilities";

interface AriMessageProps {
  text: string;
  mode: "ari" | "er";
  streaming?: boolean;
  /**
   * The stored message, when there is one. It carries what the harness
   * reported alongside the text: the quick take, the lookups made, and the
   * check of each reference against what was retrieved.
   */
  message?: AriMessageData;
  /** Follow-up suggestions are offered on the newest answer only. */
  isLast?: boolean;
  onFollowup?: (question: string) => void;
  /** Background reviews that can be started from this answer. */
  reviewKinds?: AriReviewKind[];
  onReview?: (kind: AriReviewKind) => void;
  onRetry?: () => void;
}

// Must match the sentence the system prompt instructs Ari to emit first in
// rapid mode. If one changes, the other has to change with it.
const RAPID_MODE_DISCLAIMER =
  "RAPID MODE - NOT VERIFIED AGAINST LIVE SOURCES. CONFIRM BEFORE ACTING.";
const RAPID_MODE_SENTINEL = "RAPID MODE";

export function AriMessage({
  text,
  mode,
  streaming,
  message,
  isLast,
  onFollowup,
  reviewKinds,
  onReview,
  onRetry,
}: AriMessageProps) {
  const refPrefix = useId();
  const [copied, setCopied] = useState(false);
  const [speechState, setSpeechState] = useState<
    "idle" | "loading" | "playing"
  >("idle");
  const speechHandleRef = useRef<TtsHandle | null>(null);
  const { toast } = useToast();

  const { blocks, trailingBuffer } = useMemo(
    () => parseAriStreamPartial(text + (text.endsWith("\n") ? "" : "\n")),
    [text]
  );

  // Stop playback if the message unmounts mid-speech.
  useEffect(() => {
    return () => {
      speechHandleRef.current?.stop();
      speechHandleRef.current = null;
    };
  }, []);

  async function handleListen() {
    if (speechState === "playing") {
      speechHandleRef.current?.stop();
      speechHandleRef.current = null;
      setSpeechState("idle");
      return;
    }
    if (speechState === "loading") return;

    const prose = extractProseOnly(blocks).trim();
    if (!prose) {
      toast({
        title: "Nothing to read aloud",
        description: "This response has no narrative text yet.",
      });
      return;
    }

    // Cap to keep playback short and to stay within the server's per-request
    // character cap (4000). 3500 leaves headroom for the trailing reminder.
    const spoken =
      prose.length > 3500 ? prose.slice(0, 3500) + " (truncated)" : prose;

    try {
      stopActivePlayback();
      setSpeechState("loading");
      const handle = await speakText(spoken);
      speechHandleRef.current = handle;
      setSpeechState("playing");
      handle.ended
        .catch(() => {
          /* error already surfaced */
        })
        .finally(() => {
          if (speechHandleRef.current === handle) {
            speechHandleRef.current = null;
            setSpeechState("idle");
          }
        });
    } catch (err: any) {
      setSpeechState("idle");
      speechHandleRef.current = null;
      toast({
        title: "Voice playback failed",
        description: err?.message || "Unable to synthesize speech.",
        variant: "destructive",
      });
    }
  }

  const erHasDisclaimer = useMemo(() => {
    if (mode !== "er") return true;
    return blocks.some(
      (b) =>
        b.kind === "prose" &&
        b.text.toUpperCase().includes(RAPID_MODE_SENTINEL)
    );
  }, [blocks, mode]);

  // Group consecutive citations so we can render a single "Sources" heading.
  const grouped = useMemo(() => groupBlocks(blocks), [blocks]);

  // Each reference's place in the answer, and what the harness found when it
  // checked that reference against what was retrieved this turn.
  const citations = useMemo(() => citationsOf(blocks), [blocks]);
  const citationIndex = useMemo(() => {
    const map = new Map<AriCitationBlock, number>();
    citations.forEach((c, i) => map.set(c, i));
    return map;
  }, [citations]);
  const statusByIndex = useMemo(() => {
    const map = new Map<number, AriCitationStatus>();
    for (const c of message?.evidence?.citations || []) map.set(c.index, c.status);
    return map;
  }, [message?.evidence]);
  const numbered = useMemo(
    () => new Set(citations.map((c) => c.n).filter((n) => n > 0)),
    [citations]
  );
  const followups = useMemo(() => {
    for (let i = blocks.length - 1; i >= 0; i -= 1) {
      const b = blocks[i];
      if (b.kind === "followups") return b.questions;
    }
    return [] as string[];
  }, [blocks]);

  const status = message?.status;
  const hasAnswer = text.trim().length > 0;
  const quickTake = (message?.quickTake || "").trim();
  const activity = message?.activity || [];
  const runningLookup = [...activity].reverse().find((a) => a.status === "running");
  const unconfirmed = (message?.evidence?.citations || []).filter(
    (c) => c.status === "unconfirmed"
  ).length;

  function handleCopy() {
    const prose = extractProseOnly(blocks);
    const refs = citations
      .map((c, i) => {
        const where = citationHref(c) || c.doiOrUrl;
        return `[${c.n || i + 1}] ${[c.title, c.source, where].filter(Boolean).join(". ")}`;
      })
      .join("\n");
    const body = refs ? `${prose}\n\nReferences\n${refs}` : prose;
    const summary =
      mode === "er"
        ? `${body}\n\n- Generated in rapid mode without source verification. Confirm before clinical use.`
        : body;
    navigator.clipboard.writeText(summary).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    });
  }

  return (
    <div className="space-y-3" data-testid="ari-message-root">
      {mode === "er" && !erHasDisclaimer && (
        <ErDisclaimerCallout clientInjected />
      )}

      {message?.kind === "report" && (
        <div
          className="flex items-center gap-2 rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-xs"
          data-testid="ari-report-banner"
        >
          <Telescope className="h-3.5 w-3.5 shrink-0 text-primary" />
          <span className="min-w-0">
            <span className="font-medium text-foreground">
              {message.reviewLabel || "Background review"}
            </span>
            {message.reviewTitle && (
              <span className="text-muted-foreground"> · {message.reviewTitle}</span>
            )}
          </span>
        </div>
      )}

      {activity.length > 0 && (
        <ActivityTimeline activity={activity} live={!!streaming} />
      )}

      {quickTake && (
        <QuickTake
          text={quickTake}
          superseded={hasAnswer && status !== "streaming"}
          pending={status === "streaming"}
          unverified={!hasAnswer && (status === "error" || status === "stopped")}
        />
      )}

      {/* The lookup list above already shows a search in progress; this line
          covers the moments before the first one and after the last. */}
      {streaming && !hasAnswer && !runningLookup && (
        <div
          className="flex items-center gap-2 text-xs text-muted-foreground"
          data-testid="ari-pending"
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span className="truncate">
            {mode === "er"
              ? "Answering…"
              : activity.length > 0
                ? "Writing the sourced answer…"
                : "Choosing sources…"}
          </span>
        </div>
      )}

      {grouped.map((g, i) => {
        if (g.kind === "section") {
          return mode === "ari" ? (
            <SectionPill key={i} block={g.block} />
          ) : null;
        }
        if (g.kind === "steps") {
          return (
            <StepsPanel
              key={i}
              steps={g.blocks}
              streaming={!!streaming}
            />
          );
        }
        if (g.kind === "claim") {
          return (
            <ClaimRow
              key={i}
              block={g.block}
              followingProse={g.followingProse}
            />
          );
        }
        if (g.kind === "citations") {
          return (
            <CitationGroup
              key={i}
              blocks={g.blocks}
              refPrefix={refPrefix}
              indexOf={(c) => citationIndex.get(c) ?? -1}
              statusOf={(c) => statusByIndex.get(citationIndex.get(c) ?? -1)}
              checked={!!message?.evidence}
            />
          );
        }
        if (g.kind === "prose") {
          return (
            <ProseBlock
              key={i}
              text={g.text}
              mode={mode}
              refPrefix={refPrefix}
              numbered={numbered}
            />
          );
        }
        return null;
      })}

      {/* A structured line that is still arriving is held back rather than
          shown as raw JSON. */}
      {streaming && trailingBuffer.length > 0 && !trailingBuffer.trimStart().startsWith("{") && (
        <div
          className="text-sm leading-relaxed text-muted-foreground"
          data-testid="ari-trailing-buffer"
        >
          {trailingBuffer}
        </div>
      )}

      {status === "error" && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-xs text-destructive"
          data-testid="ari-error"
        >
          <span className="flex min-w-0 items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{message?.error || "Ari could not finish this answer."}</span>
          </span>
          {onRetry && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7"
              onClick={onRetry}
              data-testid="button-ari-retry"
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Try again
            </Button>
          )}
        </div>
      )}

      {status === "stopped" && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"
          data-testid="ari-stopped"
        >
          <span>Stopped before the answer was complete.</span>
          {onRetry && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7"
              onClick={onRetry}
              data-testid="button-ari-retry"
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Ask again
            </Button>
          )}
        </div>
      )}

      {!streaming && message?.evidence && hasAnswer && (
        <EvidenceLine
          total={message.evidence.citations.length}
          unconfirmed={unconfirmed}
          calls={message.evidence.calls}
          degraded={message.evidence.degraded}
        />
      )}

      {!streaming && isLast && onFollowup && followups.length > 0 && (
        <div className="flex flex-col gap-1.5 pt-1" data-testid="ari-followups">
          {followups.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => onFollowup(q)}
              className="group inline-flex w-fit max-w-full items-start gap-1.5 rounded-md border border-border bg-background px-2.5 py-1.5 text-left text-xs text-foreground transition-colors hover:border-primary/40 hover:bg-primary/5"
              data-testid="button-ari-followup"
            >
              <CornerDownRight className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground group-hover:text-primary" />
              <span>{q}</span>
            </button>
          ))}
        </div>
      )}

      {(hasAnswer || !streaming) && (
      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        {onReview && reviewKinds && reviewKinds.length > 0 && !streaming && hasAnswer && mode !== "er" && message?.kind !== "report" && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                data-testid="button-ari-deep-review"
              >
                <Telescope className="mr-1.5 h-3.5 w-3.5" />
                Deep review
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72">
              <DropdownMenuLabel className="text-[11px] font-normal text-muted-foreground">
                Runs in the background. Keep asking while it works.
              </DropdownMenuLabel>
              {reviewKinds.map((kind) => (
                <DropdownMenuItem
                  key={kind}
                  onSelect={() => onReview(kind)}
                  className="flex flex-col items-start gap-0.5"
                  data-testid={`menu-ari-review-${kind}`}
                >
                  <span className="text-xs font-medium">{ARI_REVIEWS[kind].label}</span>
                  <span className="text-[11px] text-muted-foreground">
                    {ARI_REVIEWS[kind].description}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleListen}
          disabled={speechState === "loading" || streaming}
          data-testid="button-ari-listen"
          aria-pressed={speechState === "playing"}
          aria-label={
            speechState === "playing"
              ? "Stop voice playback"
              : "Listen to this response"
          }
        >
          {speechState === "loading" ? (
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
          ) : speechState === "playing" ? (
            <SquareIcon className="mr-1.5 h-3.5 w-3.5" />
          ) : (
            <Volume2 className="mr-1.5 h-3.5 w-3.5" />
          )}
          {speechState === "loading"
            ? "Loading…"
            : speechState === "playing"
              ? "Stop"
              : "Listen"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleCopy}
          data-testid="button-ari-copy-summary"
        >
          {copied ? (
            <Check className="mr-1.5 h-3.5 w-3.5" />
          ) : (
            <CopyIcon className="mr-1.5 h-3.5 w-3.5" />
          )}
          {mode === "er" ? "Copy ER protocol notes" : "Copy clinical summary"}
        </Button>
      </div>
      )}
    </div>
  );
}

// ---- Harness extras ---------------------------------------------------------

/**
 * The first answer, from the model alone, shown while the sourced one is
 * prepared. It is labelled as unchecked, and folds away once the sourced
 * answer has replaced it.
 */
function QuickTake({
  text,
  superseded,
  pending,
  unverified,
}: {
  text: string;
  superseded: boolean;
  pending: boolean;
  unverified: boolean;
}) {
  const [open, setOpen] = useState(!superseded);
  useEffect(() => {
    setOpen(!superseded);
  }, [superseded]);

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className={cn(
        "rounded-md border",
        superseded
          ? "border-border bg-muted/20"
          : "border-amber-300/70 bg-amber-50/60 dark:border-amber-700/60 dark:bg-amber-950/20"
      )}
      data-testid="ari-quick-take"
    >
      <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs">
        <span className="flex min-w-0 items-center gap-2">
          <Zap
            className={cn(
              "h-3.5 w-3.5 shrink-0",
              superseded ? "text-muted-foreground" : "text-amber-600 dark:text-amber-400"
            )}
          />
          <span className="font-medium text-foreground">Quick take</span>
          <span className="truncate text-muted-foreground">
            {superseded
              ? "replaced by the sourced answer below"
              : unverified
                ? "from the model alone. The sourced answer did not arrive, so confirm before acting."
                : pending
                  ? "from the model alone, while sources are checked"
                  : "from the model alone"}
          </span>
        </span>
        <ChevronDown
          className={cn("h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="prose prose-sm max-w-none border-t border-border/60 px-3 py-2 dark:prose-invert">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

/** One line under an answer: how its references fared against what was read. */
function EvidenceLine({
  total,
  unconfirmed,
  calls,
  degraded,
}: {
  total: number;
  unconfirmed: number;
  calls: number;
  degraded: boolean;
}) {
  const parts: string[] = [];
  if (total > 0) {
    parts.push(
      unconfirmed === 0
        ? `${total === 1 ? "The reference was" : `All ${total} references were`} found in what Ari retrieved`
        : `${unconfirmed} of ${total} ${total === 1 ? "reference" : "references"} could not be matched to what Ari retrieved`
    );
  } else if (calls === 0) {
    parts.push("No sources were read for this answer");
  } else {
    parts.push("Sources were read, but the answer lists no references");
  }
  if (degraded) parts.push("some sources were unavailable");
  const warn = unconfirmed > 0 || degraded || (total === 0 && calls === 0);
  return (
    <div
      className={cn(
        "flex items-start gap-1.5 text-[11px]",
        warn ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground"
      )}
      data-testid="ari-evidence-line"
    >
      {warn ? (
        <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
      ) : (
        <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
      )}
      <span>{parts.join("; ")}.</span>
    </div>
  );
}

// ---- Block grouping ---------------------------------------------------------

type GroupedBlock =
  | { kind: "section"; block: AriSectionBlock }
  | { kind: "steps"; blocks: AriStepBlock[] }
  | { kind: "claim"; block: AriClaimBlock; followingProse: string | null }
  | { kind: "citations"; blocks: AriCitationBlock[] }
  | { kind: "prose"; text: string };

function groupBlocks(blocks: AriBlock[]): GroupedBlock[] {
  const out: GroupedBlock[] = [];
  let i = 0;
  while (i < blocks.length) {
    const b = blocks[i];
    if (b.kind === "section") {
      out.push({ kind: "section", block: b });
      i += 1;
    } else if (b.kind === "step") {
      const group: AriStepBlock[] = [b];
      let j = i + 1;
      while (j < blocks.length && blocks[j].kind === "step") {
        group.push(blocks[j] as AriStepBlock);
        j += 1;
      }
      out.push({ kind: "steps", blocks: group });
      i = j;
    } else if (b.kind === "claim") {
      const next = blocks[i + 1];
      if (next && next.kind === "prose") {
        out.push({
          kind: "claim",
          block: b,
          followingProse: next.text,
        });
        i += 2;
      } else {
        out.push({ kind: "claim", block: b, followingProse: null });
        i += 1;
      }
    } else if (b.kind === "citation") {
      const group: AriCitationBlock[] = [b];
      let j = i + 1;
      while (j < blocks.length && blocks[j].kind === "citation") {
        group.push(blocks[j] as AriCitationBlock);
        j += 1;
      }
      out.push({ kind: "citations", blocks: group });
      i = j;
    } else if (b.kind === "prose") {
      out.push({ kind: "prose", text: b.text });
      i += 1;
    } else {
      i += 1;
    }
  }
  return out;
}

// ---- Renderers --------------------------------------------------------------

function SectionPill({ block }: { block: AriSectionBlock }) {
  const cap = isActiveCapability(block.capability)
    ? ARI_CAPABILITIES.find((c) => c.id === block.capability)
    : undefined;
  const display = cap?.displayName || block.capability;
  return (
    <div
      className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/5 px-2.5 py-0.5 text-xs font-medium text-primary"
      data-testid="ari-section-pill"
    >
      Ari · {display}
    </div>
  );
}

function StepsPanel({
  steps,
  streaming,
}: {
  steps: AriStepBlock[];
  streaming: boolean;
}) {
  // Auto-collapse the trace once Ari is done. While streaming, keep it open so
  // the clinician can watch each callback land in real time.
  const [open, setOpen] = useState(true);
  useEffect(() => {
    if (!streaming) setOpen(false);
  }, [streaming]);

  const lastStepNum = steps[steps.length - 1]?.stepNumber ?? 0;
  const allComplete = steps.every((s) => s.status === "complete");

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <div
        className="overflow-hidden rounded-md border border-border bg-card"
        data-testid="ari-steps-panel"
      >
        <CollapsibleTrigger
          className="flex w-full items-center gap-2 border-b border-border bg-muted/40 px-3 py-2 text-left text-xs hover:bg-muted/60"
          data-testid="button-ari-steps-toggle"
        >
          <Activity className="h-3.5 w-3.5 text-primary" />
          <span className="font-semibold text-foreground">
            {streaming
              ? `Working through your question - Step ${lastStepNum}`
              : `Reasoning steps · ${steps.length}`}
          </span>
          {streaming && (
            <Loader2
              className="h-3 w-3 animate-spin text-muted-foreground"
              aria-hidden="true"
            />
          )}
          {!streaming && allComplete && (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
          )}
          <ChevronDown
            className={cn(
              "ml-auto h-3.5 w-3.5 text-muted-foreground transition-transform",
              open && "rotate-180"
            )}
          />
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ol className="flex flex-col">
            {steps.map((s, idx) => {
              const isLast = idx === steps.length - 1;
              const isInFlight = streaming && isLast;
              return (
                <StepItem
                  key={s.stepNumber}
                  step={s}
                  inFlight={isInFlight}
                />
              );
            })}
          </ol>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
}

function StepItem({
  step,
  inFlight,
}: {
  step: AriStepBlock;
  inFlight: boolean;
}) {
  const StatusIcon = inFlight
    ? Loader2
    : step.status === "complete"
      ? CheckCircle2
      : step.status === "partial"
        ? AlertTriangle
        : XCircle;
  const iconColor = inFlight
    ? "text-primary"
    : step.status === "complete"
      ? "text-emerald-600"
      : step.status === "partial"
        ? "text-amber-500"
        : "text-muted-foreground";

  return (
    <li
      className="flex gap-3 border-b border-border px-3 py-2 last:border-b-0"
      data-testid={`ari-step-${step.stepNumber}`}
    >
      <div className="flex flex-col items-center pt-0.5">
        <StatusIcon
          className={cn(
            "h-4 w-4 shrink-0",
            iconColor,
            inFlight && "animate-spin"
          )}
        />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2 text-xs">
          <span className="font-semibold text-foreground">
            Step {step.stepNumber}
          </span>
          <span className="font-medium text-foreground">
            {step.description}
          </span>
        </div>
        {step.partialResults && (
          <p className="mt-1 whitespace-pre-wrap break-words text-xs text-muted-foreground">
            {step.partialResults}
          </p>
        )}
        {!step.partialResults && step.status === "no_result" && (
          <p className="mt-1 text-xs italic text-muted-foreground">
            No result returned for this step.
          </p>
        )}
      </div>
    </li>
  );
}

function ClaimRow({
  block,
  followingProse,
}: {
  block: AriClaimBlock;
  followingProse: string | null;
}) {
  const verified = block.verified;
  return (
    <div
      className={cn(
        "rounded-md border px-3 py-2",
        verified
          ? "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/30"
          : "border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/40"
      )}
      data-testid={verified ? "ari-claim-verified" : "ari-claim-unverified"}
    >
      <div className="flex items-start justify-between gap-3">
        <p
          className={cn(
            "text-sm leading-relaxed",
            verified
              ? "text-emerald-900 dark:text-emerald-100"
              : "text-amber-900 dark:text-amber-100"
          )}
        >
          {block.claim}
        </p>
        <Badge
          variant={verified ? "secondary" : "destructive"}
          className={cn(
            "shrink-0 gap-1 text-[11px] font-semibold uppercase tracking-wide",
            verified
              ? "bg-emerald-600 text-white hover:bg-emerald-600"
              : "bg-amber-500 text-white hover:bg-amber-500"
          )}
        >
          {verified ? (
            <>
              <CheckCircle2 className="h-3 w-3" />
              Verified
            </>
          ) : (
            <>
              <AlertTriangle className="h-3 w-3" />
              Unverified
            </>
          )}
        </Badge>
      </div>
      <div
        className={cn(
          "mt-1 text-[11px]",
          verified
            ? "text-emerald-700 dark:text-emerald-300"
            : "text-amber-700 dark:text-amber-300"
        )}
      >
        {verified
          ? `Verified via ${block.verificationSource || "primary source"}`
          : "UNVERIFIED - confirm independently."}
      </div>
      {followingProse && (
        <div className="mt-2 border-t border-current/10 pt-2 text-sm leading-relaxed opacity-90">
          <div className="prose prose-sm max-w-none dark:prose-invert">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {followingProse}
            </ReactMarkdown>
          </div>
        </div>
      )}
    </div>
  );
}

const CITATION_STATUS: Record<
  AriCitationStatus,
  { label: string; hint: string; className: string; icon: typeof CheckCircle2 }
> = {
  retrieved: {
    label: "Retrieved",
    hint: "Ari read this source while writing the answer.",
    className:
      "border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
    icon: CheckCircle2,
  },
  earlier: {
    label: "Cited earlier",
    hint: "Retrieved for an earlier answer in this conversation.",
    className: "border-border bg-muted text-muted-foreground",
    icon: CircleDashed,
  },
  unconfirmed: {
    label: "Not retrieved",
    hint: "Ari cited this from memory and did not read it this turn. Check it before relying on it.",
    className:
      "border-amber-400/60 bg-amber-100/70 text-amber-900 dark:border-amber-600/60 dark:bg-amber-950/40 dark:text-amber-200",
    icon: AlertTriangle,
  },
};

function CitationGroup({
  blocks,
  refPrefix,
  indexOf,
  statusOf,
  checked,
}: {
  blocks: AriCitationBlock[];
  refPrefix?: string;
  indexOf?: (c: AriCitationBlock) => number;
  statusOf?: (c: AriCitationBlock) => AriCitationStatus | undefined;
  /** True once the harness has checked this answer's references. */
  checked?: boolean;
}) {
  return (
    <div
      className="rounded-md border border-border bg-card p-3"
      data-testid="ari-citation-group"
    >
      <div className="mb-2 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        References
      </div>
      <ul className="space-y-2">
        {blocks.map((c, i) => {
          const href = citationHref(c);
          const linkLabel = c.title?.trim() || c.source || c.doiOrUrl;
          const status = checked ? statusOf?.(c) : undefined;
          const meta = status ? CITATION_STATUS[status] : null;
          const position = indexOf ? indexOf(c) : i;
          const number = c.n > 0 ? c.n : 0;
          return (
            <li
              key={i}
              id={refPrefix && number ? `${refPrefix}-ref-${number}` : undefined}
              className="flex scroll-mt-24 gap-2.5 rounded border border-border bg-muted/40 px-3 py-2 text-xs transition-shadow target:ring-2 target:ring-primary data-[flash=true]:ring-2 data-[flash=true]:ring-primary"
              data-testid={`ari-citation-${position >= 0 ? position : i}`}
            >
              {number > 0 && (
                <span className="mt-0.5 inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded bg-background px-1 text-[11px] font-semibold tabular-nums text-foreground ring-1 ring-border">
                  {number}
                </span>
              )}
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                {href ? (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-start gap-1 text-sm font-medium text-primary hover:underline"
                    data-testid={`link-ari-citation-${i}`}
                  >
                    <span className="break-words">{linkLabel}</span>
                    <ExternalLink className="mt-0.5 h-3 w-3 shrink-0" />
                  </a>
                ) : (
                  <span className="text-sm font-medium text-foreground">
                    {linkLabel}
                  </span>
                )}
                <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
                  {c.title && c.source && c.title !== c.source && (
                    <span data-testid={`text-ari-citation-source-${i}`}>
                      {c.source}
                    </span>
                  )}
                  {c.evidenceClass && (
                    <Badge variant="outline" className="text-[10px]">
                      {c.evidenceClass}
                    </Badge>
                  )}
                  {meta && (
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-medium",
                        meta.className
                      )}
                      title={meta.hint}
                      data-testid={`badge-ari-citation-${status}`}
                    >
                      <meta.icon className="h-3 w-3" />
                      {meta.label}
                    </span>
                  )}
                  {/^\d{4,9}$/.test(c.pmid) && (
                    <a
                      href={`https://pubmed.ncbi.nlm.nih.gov/${c.pmid}/`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] hover:text-primary hover:underline"
                    >
                      PMID {c.pmid}
                    </a>
                  )}
                  {c.doiOrUrl && (
                    <span className="break-all text-[11px] opacity-70">
                      {c.doiOrUrl}
                    </span>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Turn the inline [n] markers of an answer into links to its numbered
 * references. Only numbers that have a reference are linked, and markers that
 * are already part of a Markdown link are left alone.
 */
function linkReferenceMarkers(text: string, numbered: Set<number>): string {
  if (numbered.size === 0) return text;
  return text.replace(/\[(\d{1,3})\]/g, (match, digits: string, offset: number) => {
    const n = Number(digits);
    if (!numbered.has(n)) return match;
    const before = text[offset - 1];
    const after = text[offset + match.length];
    if (before === "]" || before === "\\" || before === "!" || after === "(" || after === "[" || after === ":") {
      return match;
    }
    return `[${n}](#ari-ref-${n})`;
  });
}

function ProseBlock({
  text,
  mode,
  refPrefix,
  numbered,
}: {
  text: string;
  mode: "ari" | "er";
  refPrefix?: string;
  numbered?: Set<number>;
}) {
  // ER mode: render the disclaimer line as a yellow callout if it is the
  // first prose block - and only the first time we see it so we don't repeat.
  const isErDisclaimer =
    mode === "er" && text.toUpperCase().startsWith(RAPID_MODE_SENTINEL);
  if (isErDisclaimer) {
    return <ErDisclaimerCallout text={text} />;
  }
  const source = numbered && refPrefix ? linkReferenceMarkers(text, numbered) : text;
  return (
    <div
      className="prose prose-sm max-w-none dark:prose-invert prose-table:text-xs prose-th:text-left"
      data-testid="ari-prose"
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => (
            <ProseLink href={href} refPrefix={refPrefix}>
              {children}
            </ProseLink>
          ),
          table: ({ children }) => (
            <div className="overflow-x-auto">
              <table>{children}</table>
            </div>
          ),
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  );
}

function ProseLink({
  href,
  refPrefix,
  children,
}: {
  href?: string;
  refPrefix?: string;
  children?: ReactNode;
}) {
  const marker = href?.match(/^#ari-ref-(\d+)$/);
  if (marker && refPrefix) {
    const n = marker[1];
    return (
      <button
        type="button"
        onClick={() => {
          const el = document.getElementById(`${refPrefix}-ref-${n}`);
          if (!el) return;
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.setAttribute("data-flash", "true");
          window.setTimeout(() => el.removeAttribute("data-flash"), 1600);
        }}
        className="mx-px inline rounded bg-primary/10 px-1 py-px align-[0.15em] text-[10px] font-semibold tabular-nums leading-none text-primary no-underline hover:bg-primary/20"
        aria-label={`Reference ${n}`}
        data-testid="button-ari-ref"
      >
        {n}
      </button>
    );
  }
  const external = !!href && /^https?:\/\//i.test(href);
  return (
    <a
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
    >
      {children}
    </a>
  );
}

function ErDisclaimerCallout({
  text,
  clientInjected,
}: {
  text?: string;
  clientInjected?: boolean;
}) {
  return (
    <div
      role="alert"
      className="rounded-md border border-amber-400 bg-amber-100 px-3 py-2 text-xs font-medium text-amber-900 dark:border-amber-600 dark:bg-amber-950/40 dark:text-amber-200"
      data-testid="ari-er-disclaimer"
    >
      <div className="flex items-center gap-2">
        <AlertTriangle className="h-4 w-4" />
        <span>{text || RAPID_MODE_DISCLAIMER}</span>
      </div>
      {clientInjected && import.meta.env.DEV && (
        <div className="mt-1 text-[10px] uppercase tracking-wider text-amber-700 dark:text-amber-300">
          (client-injected fallback)
        </div>
      )}
    </div>
  );
}
