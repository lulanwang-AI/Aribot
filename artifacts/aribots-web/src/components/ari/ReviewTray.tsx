import { useEffect, useState } from "react";
import { AlertTriangle, Check, Loader2, RotateCcw, Telescope, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { pastTense } from "@/lib/ariSources";
import type { AriReviewTask } from "@/stores/ariStore";

interface ReviewTrayProps {
  reviews: AriReviewTask[];
  onCancel: (id: string) => void;
  onDismiss: (id: string) => void;
  onOpenReport: (messageId: string) => void;
  onRerun: (review: AriReviewTask) => void;
}

function elapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/**
 * Background reviews for this conversation. A review is slower, deeper work
 * that Ari runs to the side: the composer below stays usable throughout, and
 * the finished report is added to the conversation.
 */
export function ReviewTray({
  reviews,
  onCancel,
  onDismiss,
  onOpenReport,
  onRerun,
}: ReviewTrayProps) {
  const anyRunning = reviews.some((r) => r.status === "running");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!anyRunning) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [anyRunning]);

  if (reviews.length === 0) return null;

  return (
    <div
      className="border-t border-border bg-background/80 px-4 py-2 backdrop-blur-sm sm:px-6"
      data-testid="region-ari-reviews"
    >
      <div className="mx-auto w-full max-w-4xl">
        <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
          <Telescope className="h-3 w-3" />
          Background reviews
        </div>
        <ul className="grid gap-1.5 sm:grid-cols-2">
          {reviews.map((r) => {
            const running = r.status === "running";
            const last = r.activity[r.activity.length - 1];
            return (
              <li
                key={r.id}
                className={cn(
                  "flex items-start gap-2 rounded-md border bg-card px-2.5 py-2 text-xs",
                  r.status === "done"
                    ? "border-emerald-500/40"
                    : r.status === "running"
                      ? "border-primary/40"
                      : "border-amber-400/60"
                )}
                data-testid={`card-ari-review-${r.status}`}
              >
                <span className="mt-0.5 shrink-0">
                  {running ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  ) : r.status === "done" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-medium text-foreground">{r.label}</span>
                    {r.startedBy === "ari" && (
                      <span className="rounded bg-muted px-1 text-[10px] text-muted-foreground">
                        started by Ari
                      </span>
                    )}
                    {running && (
                      <span className="tabular-nums text-muted-foreground">
                        {elapsed(now - r.startedAt)}
                      </span>
                    )}
                  </div>
                  <div className="truncate text-muted-foreground" title={r.title}>
                    {r.title}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    {running
                      ? last
                        ? `${last.status === "running" ? last.label : pastTense(last.label)}${
                            last.detail ? ` · ${last.detail}` : ""
                          }`
                        : "Planning the search…"
                      : r.status === "done"
                        ? `Report added to the conversation · ${r.activity.length} lookups · ${elapsed(
                            (r.finishedAt || r.startedAt) - r.startedAt
                          )}`
                        : r.status === "interrupted"
                          ? r.error === "Cancelled."
                            ? "Cancelled."
                            : "Interrupted when the page was closed."
                          : r.error || "The review did not finish."}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  {running ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-[11px]"
                      onClick={() => onCancel(r.id)}
                      data-testid="button-ari-review-cancel"
                    >
                      Cancel
                    </Button>
                  ) : (
                    <>
                      {r.status === "done" && r.messageId && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-[11px]"
                          onClick={() => onOpenReport(r.messageId!)}
                          data-testid="button-ari-review-open"
                        >
                          View
                        </Button>
                      )}
                      {r.status !== "done" && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 px-2 text-[11px]"
                          onClick={() => onRerun(r)}
                          data-testid="button-ari-review-rerun"
                        >
                          <RotateCcw className="mr-1 h-3 w-3" />
                          Run again
                        </Button>
                      )}
                      <button
                        type="button"
                        className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                        onClick={() => onDismiss(r.id)}
                        aria-label="Dismiss"
                        title="Dismiss"
                        data-testid="button-ari-review-dismiss"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
