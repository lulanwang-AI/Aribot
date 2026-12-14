import { useCallback, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import { recordEvent } from "@/lib/analytics";
import { TopBar } from "@/components/ari/TopBar";
import { MessageList } from "@/components/ari/MessageList";
import { Composer } from "@/components/ari/Composer";
import { HarnessBar } from "@/components/ari/HarnessBar";
import { ReviewTray } from "@/components/ari/ReviewTray";
import { useAriStore } from "@/stores/ariStore";
import { useAriChat } from "@/hooks/use-ari-chat";
import { capabilityIdsFor, type AriProduct } from "@shared/ari/capabilities";

const PRODUCT: AriProduct = "aribots";

interface MeResponse {
  user: {
    id: string;
    email?: string;
    username?: string;
    licenseType?: string;
  };
  onboarded: boolean;
  sessionStartedAt: number;
}

export default function Aribot() {

  useEffect(() => {
    recordEvent("page_view", { section: "aribot" });
    recordEvent("chat_opened", { specialty: undefined });
  }, []);

  const meQuery = useQuery<MeResponse>({
    queryKey: ["/api/ari/me"],
    retry: false,
  });

  // Onboarding is currently optional — clinicians can complete it at
  // /aribot/onboarding but are no longer forced through it before using Ari.

  const setCapability = useAriStore((s) => s.setCapability);
  const sessionStartedAt = useAriStore((s) => s.sessionStartedAt);
  const query = useAriStore((s) => s.draft);
  const setQuery = useAriStore((s) => s.setDraft);

  // The harness: send and stop, retries, follow-ups and background reviews.
  // An answer keeps arriving in its own conversation if the clinician
  // switches tab, and reviews run to the side while the composer stays free.
  const chat = useAriChat(PRODUCT);
  const { mode, messages, streaming } = chat;

  const handleClearScratch = useCallback(() => {
    setQuery("");
  }, [setQuery]);

  const openReport = useCallback((messageId: string) => {
    document
      .querySelector(`[data-testid="message-assistant-${messageId}"]`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  // Keyboard shortcuts: Cmd/Ctrl+1-9 to switch to one of this product's skills.
  useEffect(() => {
    const ids = capabilityIdsFor(PRODUCT);
    function onKey(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey)) return;
      const num = Number(e.key);
      if (!Number.isInteger(num) || num < 1 || num > ids.length) return;
      e.preventDefault();
      setCapability(ids[num - 1]);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setCapability]);

  if (meQuery.isLoading) {
    return (
      <div className="flex h-full items-center justify-center" data-testid="loader-ari-me">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // /me should always succeed now that sign-in is optional, but if it does
  // fail (network blip, server error) keep the page usable instead of
  // forcing the user to a sign-in screen.
  const user = meQuery.data?.user ?? null;

  const isEr = mode === "er";

  return (
    <div
      className="relative flex h-full flex-col overflow-hidden"
      data-testid="page-aribot"
      data-mode={mode}
    >
      {/* Mode-aware animated gradient backdrops. Two layers crossfade
          when the user toggles between Ari and ER so the whole surface
          gently shifts color rather than snapping. */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br from-sky-50/60 via-background to-indigo-50/40 dark:from-sky-950/30 dark:via-background dark:to-indigo-950/20"
        initial={false}
        animate={{ opacity: isEr ? 0 : 1 }}
        transition={{ duration: 0.6, ease: "easeInOut" }}
        data-testid="bg-ari-gradient"
      />
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br from-rose-100/70 via-orange-50/40 to-amber-100/50 dark:from-rose-950/40 dark:via-background dark:to-orange-950/25"
        initial={false}
        animate={{ opacity: isEr ? 1 : 0 }}
        transition={{ duration: 0.6, ease: "easeInOut" }}
        data-testid="bg-er-gradient"
      />
      <TopBar onClear={handleClearScratch} product={PRODUCT} />
      <div className="flex min-h-0 flex-1 flex-col">
        <main className="flex min-h-0 flex-1 flex-col">
          <div
            className="flex-1 overflow-y-auto"
            data-testid="region-ari-conversation"
          >
            <div className="mx-auto w-full max-w-4xl">
              <MessageList
                messages={messages}
                streaming={streaming}
                product={PRODUCT}
                onFollowup={chat.sendFollowup}
                onRetry={chat.retry}
                onReview={chat.reviewAnswer}
                reviewKindsFor={chat.reviewKindsFor}
              />
            </div>
          </div>
          <ReviewTray
            reviews={chat.reviews}
            onCancel={chat.cancelReview}
            onDismiss={chat.dismissReview}
            onOpenReport={openReport}
            onRerun={chat.rerunReview}
          />
          <HarnessBar
            product={PRODUCT}
            mode={mode}
            primary={chat.capability}
            additional={chat.additionalCapabilities}
            onRemove={chat.toggleCapability}
            context={chat.context}
            reviewSubject={chat.reviewSubject}
            onStartReview={chat.reviewFromBar}
            runningReviews={chat.runningReviews}
          />
          <Composer
            query={query}
            setQuery={setQuery}
            onSend={chat.send}
            onAbort={chat.stop}
            streaming={streaming}
            product={PRODUCT}
          />
          <footer
            className="border-t border-border bg-muted/10 px-4 py-2 text-[11px] text-muted-foreground backdrop-blur-sm sm:px-6"
            data-testid="footer-ari"
          >
            <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-2">
              <span>
                {user?.licenseType || "Clinician"}
                {(user?.email || user?.username) && (
                  <>
                    {" · "}
                    <span data-testid="text-ari-user">
                      {user.email || user.username}
                    </span>
                  </>
                )}
              </span>
              <span>
                Session started{" "}
                <span data-testid="text-ari-session-started">
                  {new Date(sessionStartedAt).toLocaleTimeString()}
                </span>
              </span>
            </div>
          </footer>
        </main>
      </div>
    </div>
  );
}
