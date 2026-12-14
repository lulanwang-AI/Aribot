import { useState } from "react";
import { Link } from "wouter";
import { Plug, Sparkles, Telescope, X, Zap } from "lucide-react";
import {
  ARI_REVIEWS,
  ARI_SOURCES,
  GENERAL_HARNESS,
  getCapability,
  harnessFor,
  type AriCapabilityId,
  type AriProduct,
  type AriReviewKind,
  type AriSourceId,
} from "@shared/ari/capabilities";
import { getCapabilityIcon } from "@/lib/capabilityIcons";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { AriContext } from "@/lib/ariApi";

interface HarnessBarProps {
  product: AriProduct;
  mode: "ari" | "er";
  primary: AriCapabilityId | null;
  additional: AriCapabilityId[];
  onRemove: (id: AriCapabilityId) => void;
  context: AriContext | undefined;
  /** The question a review started from here would work on. */
  reviewSubject: string;
  onStartReview: (kind: AriReviewKind) => void;
  runningReviews: number;
}

/**
 * What the next question will load: the skill, the sources it will read, and
 * the clinician's connected systems. This is the harness made visible, so a
 * clinician can see before sending where the answer will come from.
 */
export function HarnessBar({
  product,
  mode,
  primary,
  additional,
  onRemove,
  context,
  reviewSubject,
  onStartReview,
  runningReviews,
}: HarnessBarProps) {
  const [reviewOpen, setReviewOpen] = useState(false);

  if (mode === "er") {
    return (
      <div
        className="flex items-center gap-1.5 px-1.5 pt-2 text-[11px] text-muted-foreground"
        data-testid="region-ari-harness"
      >
        <Zap className="h-3 w-3 shrink-0 text-rose-600 dark:text-rose-400" />
        <span>Rapid mode. No sources are read. Confirm before acting.</span>
      </div>
    );
  }

  const ids: AriCapabilityId[] = [...(primary ? [primary] : []), ...additional];
  const harnesses = ids.length > 0 ? ids.map((id) => harnessFor(id)) : [GENERAL_HARNESS];

  const sources: AriSourceId[] = [];
  const bodies: string[] = [];
  const reviews: AriReviewKind[] = [];
  let usesConnected = false;
  for (const h of harnesses) {
    for (const s of h.sources) if (!sources.includes(s)) sources.push(s);
    for (const b of h.guidelineBodies) if (!bodies.includes(b)) bodies.push(b);
    for (const r of h.reviews) if (!reviews.includes(r)) reviews.push(r);
    usesConnected = usesConnected || h.usesConnectedSystems;
  }
  const shownSources = sources.filter(
    (s) => s !== "guidelines" || context?.guidelineSearch !== false
  );
  const connected = usesConnected ? context?.connected || [] : [];
  const subject = reviewSubject.trim();

  return (
    <div className="px-1.5 pt-2" data-testid="region-ari-harness">
      <TooltipProvider delayDuration={150}>
        {/* One quiet line under the question box. It scrolls sideways on a
            phone, where vertical space belongs to the conversation. */}
        <div className="flex w-full items-center gap-x-2 overflow-x-auto whitespace-nowrap text-[11px] text-muted-foreground [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {/* Skill */}
          <div className="flex shrink-0 items-center gap-1.5" data-testid="region-ari-capability-chips">
            {ids.length === 0 ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    className="inline-flex cursor-default items-center gap-1"
                    data-testid="chip-capability-auto"
                  >
                    <Sparkles className="h-3 w-3" aria-hidden />
                    Auto
                  </span>
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs">
                  Ari picks the skill from your question. Use + to pin one.
                </TooltipContent>
              </Tooltip>
            ) : (
              ids.map((id) => {
                const meta = getCapability(id);
                const Icon = getCapabilityIcon(id);
                return (
                  <span
                    key={id}
                    data-testid={`chip-capability-${id}`}
                    className="inline-flex items-center gap-1 rounded-full bg-muted py-0.5 pl-2 pr-1 font-medium text-foreground"
                  >
                    <Icon className="h-3 w-3" aria-hidden />
                    <span>{meta.displayName}</span>
                    <button
                      type="button"
                      onClick={() => onRemove(id)}
                      className="rounded-full p-0.5 text-muted-foreground hover:bg-background hover:text-foreground"
                      data-testid={`button-remove-capability-${id}`}
                      aria-label={`Remove ${meta.displayName}`}
                      title="Remove"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                );
              })
            )}
          </div>

          {/* Sources */}
          <div className="flex shrink-0 items-center gap-1.5" data-testid="region-ari-sources">
            <span aria-hidden className="opacity-50">
              ·
            </span>
            <span>Reads</span>
            {shownSources.map((id, i) => {
              const src = ARI_SOURCES[id];
              return (
                <Tooltip key={id}>
                  <TooltipTrigger asChild>
                    <span
                      className="cursor-default underline decoration-dotted decoration-muted-foreground/40 underline-offset-2 hover:text-foreground"
                      data-testid={`chip-source-${id}`}
                    >
                      {src.label}
                      {i < shownSources.length - 1 || connected.length > 0 ? "," : ""}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-xs">
                    <p>{src.description}</p>
                    {id === "guidelines" && bodies.length > 0 && (
                      <p className="mt-1 opacity-80">{bodies.join(", ")}</p>
                    )}
                  </TooltipContent>
                </Tooltip>
              );
            })}
            {connected.map((name) => (
              <Tooltip key={name}>
                <TooltipTrigger asChild>
                  <span
                    className="inline-flex cursor-default items-center gap-1 text-foreground"
                    data-testid={`chip-connected-${name}`}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />
                    {name}
                  </span>
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs">
                  Connected by you. Ari can read from it when the question needs it.
                </TooltipContent>
              </Tooltip>
            ))}
            {usesConnected && connected.length === 0 && product === "aribots" && context && (
              <Link
                href="/connections"
                className="inline-flex items-center gap-1 hover:text-foreground"
                data-testid="link-ari-connect"
              >
                <span aria-hidden className="opacity-50">
                  ·
                </span>
                <Plug className="h-3 w-3" aria-hidden />
                Connect a system
              </Link>
            )}
          </div>

          {/* Background review */}
          {reviews.length > 0 && (
            <div className="sticky right-0 ml-auto shrink-0 bg-gradient-to-l from-background from-70% to-transparent pl-4 sm:static sm:bg-none sm:pl-0">
              <Popover open={reviewOpen} onOpenChange={setReviewOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 gap-1 px-2 text-[11px] font-normal text-muted-foreground hover:text-foreground"
                    aria-label="Deep review"
                    title="Deep review"
                    data-testid="button-ari-review-menu"
                  >
                    <Telescope className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Deep review</span>
                    {runningReviews > 0 && (
                      <span className="rounded-full bg-foreground/10 px-1.5 text-[10px] font-medium text-foreground">
                        {runningReviews}
                      </span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  align="end"
                  sideOffset={8}
                  className="w-80 p-1"
                  data-testid="popover-ari-review-menu"
                >
                  <div className="px-2 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Run in the background
                  </div>
                  <p className="px-2 pb-1.5 text-[11px] text-muted-foreground">
                    {subject ? (
                      <>
                        A slower, deeper pass on:{" "}
                        <span className="text-foreground">
                          {subject.length > 90 ? subject.slice(0, 90) + "…" : subject}
                        </span>
                        . You can keep asking while it runs.
                      </>
                    ) : (
                      "Type a question, or ask one first. The review works on that."
                    )}
                  </p>
                  <ul>
                    {reviews.map((kind) => {
                      const review = ARI_REVIEWS[kind];
                      return (
                        <li key={kind}>
                          <button
                            type="button"
                            disabled={!subject}
                            className="flex w-full flex-col items-start rounded-md px-2 py-1.5 text-left text-xs hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50"
                            onClick={() => {
                              setReviewOpen(false);
                              onStartReview(kind);
                            }}
                            data-testid={`button-start-review-${kind}`}
                          >
                            <span className="font-medium text-foreground">{review.label}</span>
                            <span className="text-[11px] text-muted-foreground">
                              {review.description}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </PopoverContent>
              </Popover>
            </div>
          )}
        </div>
      </TooltipProvider>
    </div>
  );
}
