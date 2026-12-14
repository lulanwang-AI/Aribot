import { useEffect, useState } from "react";
import { AlertTriangle, Check, ChevronDown, Loader2 } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { pastTense, sourceIcon, sourceLabel } from "@/lib/ariSources";
import type { AriActivity } from "@/stores/ariStore";

interface ActivityTimelineProps {
  activity: AriActivity[];
  /** True while the answer these lookups belong to is still arriving. */
  live: boolean;
}

/**
 * The lookups Ari made for an answer: which source, what it asked for, and
 * whether it came back. Open while the answer is arriving so the clinician can
 * see what is being read; folded to one line once it is done.
 */
export function ActivityTimeline({ activity, live }: ActivityTimelineProps) {
  const [open, setOpen] = useState(live);
  useEffect(() => {
    if (!live) setOpen(false);
  }, [live]);

  if (activity.length === 0) return null;

  const failed = activity.filter((a) => a.status === "failed").length;
  const running = activity.filter((a) => a.status === "running").length;
  const sources = Array.from(new Set(activity.map((a) => sourceLabel(a.source))));
  const summary =
    running > 0
      ? `${activity.length} ${activity.length === 1 ? "lookup" : "lookups"} so far`
      : `${activity.length} ${activity.length === 1 ? "lookup" : "lookups"} across ${sources.join(", ")}`;

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="rounded-md border border-border bg-muted/30"
      data-testid="ari-activity"
    >
      <CollapsibleTrigger
        className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-xs text-muted-foreground hover:text-foreground"
        data-testid="button-ari-activity-toggle"
      >
        <span className="flex min-w-0 items-center gap-2">
          {running > 0 ? (
            <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-primary" />
          ) : failed > 0 ? (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          ) : (
            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          )}
          <span className="truncate">
            {summary}
            {failed > 0 && running === 0 && ` · ${failed} did not return`}
          </span>
        </span>
        <ChevronDown
          className={cn("h-3.5 w-3.5 shrink-0 transition-transform", open && "rotate-180")}
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ol className="space-y-1 border-t border-border px-3 py-2">
          {activity.map((a) => {
            const Icon = sourceIcon(a.source);
            return (
              <li
                key={a.id}
                className="flex items-start gap-2 text-xs"
                data-testid={`ari-activity-${a.status}`}
              >
                <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="font-medium text-foreground">
                    {a.status === "running" ? a.label : pastTense(a.label)}
                  </span>
                  {a.detail && (
                    <span className="break-words text-muted-foreground"> · {a.detail}</span>
                  )}
                </span>
                <span className="shrink-0">
                  {a.status === "running" ? (
                    <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
                  ) : a.status === "failed" ? (
                    <span className="text-amber-700 dark:text-amber-400">no result</span>
                  ) : (
                    <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      </CollapsibleContent>
    </Collapsible>
  );
}
