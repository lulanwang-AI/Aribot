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
import { sourceIcon } from "@/lib/ariSources";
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
        className="border-t border-border bg-muted/30 px-4 py-2 sm:px-6"
        data-testid="region-ari-harness"
      >
        <div className="mx-auto flex w-full max-w-4xl items-center gap-2 text-[11px] text-muted-foreground">
          <Zap className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            Rapid mode answers from the model alone. No sources are read and
            nothing is checked. Confirm before acting.
          </span>
        </div>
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
    <div
      className="border-t border-border bg-muted/30 px-4 py-2 sm:px-6"
      data-testid="region-ari-harness"
    >
      <TooltipProvider delayDuration={150}>
        {/* One scrollable line on a phone, where vertical space belongs to the
            conversation; wraps on wider screens. */}
        <div className="mx-auto flex w-full max-w-4xl items-center gap-x-3 gap-y-1.5 overflow-x-auto whitespace-nowrap text-[11px] [scrollbar-width:none] sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden">
          {/* Skill */}
          <div className="flex shrink-0 items-center gap-1.5 sm:shrink sm:flex-wrap" data-testid="region-ari-capability-chips">
            <span className="font-medium uppercase tracking-wider text-muted-foreground">
              Skill
            </span>
            {ids.length === 0 ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2 py-0.5 text-foreground"
                    data-testid="chip-capability-auto"
                  >
                    <Sparkles className="h-3 w-3 text-primary" aria-hidden />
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
                    className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-primary"
                  >
                    <Icon className="h-3 w-3" aria-hidden />
                    <span>{meta.displayName}</span>
                    <button
                      type="button"
                      onClick={() => onRemove(id)}
                      className="ml-0.5 rounded-full p-0.5 hover:bg-accent"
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
          <div className="flex shrink-0 items-center gap-1.5 sm:shrink sm:flex-wrap" data-testid="region-ari-sources">
            <span className="font-medium uppercase tracking-wider text-muted-foreground">
              Reads
            </span>
            {shownSources.map((id) => {
              const src = ARI_SOURCES[id];
              const Icon = sourceIcon(id);
              return (
                <Tooltip key={id}>
                  <TooltipTrigger asChild>
                    <span
                      className="inline-flex cursor-default items-center gap-1 rounded-full border border-border bg-background px-2 py-0.5 text-foreground"
                      data-testid={`chip-source-${id}`}
                    >
                      <Icon className="h-3 w-3 text-muted-foreground" aria-hidden />
                      {src.label}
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
                    className="inline-flex cursor-default items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-emerald-800 dark:text-emerald-300"
                    data-testid={`chip-connected-${name}`}
                  >
                    <Plug className="h-3 w-3" aria-hidden />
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
                className="inline-flex items-center gap-1 rounded-full border border-dashed border-border px-2 py-0.5 text-muted-foreground hover:border-primary/40 hover:text-primary"
                data-testid="link-ari-connect"
              >
                <Plug className="h-3 w-3" aria-hidden />
                Connect a system
              </Link>
            )}
          </div>

          {/* Background review */}
          {reviews.length > 0 && (
            <div className="sticky right-0 ml-auto shrink-0 bg-gradient-to-l from-muted from-70% to-transparent pl-4 sm:static sm:bg-none sm:pl-0">
              <Popover open={reviewOpen} onOpenChange={setReviewOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 gap-1 px-2 text-[11px]"
                    aria-label="Deep review"
                    title="Deep review"
                    data-testid="button-ari-review-menu"
                  >
                    <Telescope className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Deep review</span>
                    {runningReviews > 0 && (
                      <span className="rounded-full bg-primary/15 px-1.5 text-[10px] font-medium text-primary">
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
