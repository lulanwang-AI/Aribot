import { useCallback, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { recordEvent } from "@/lib/analytics";
import { TopBar } from "@/components/ari/TopBar";
import { ChatGreeting, MessageList, SkillChips } from "@/components/ari/MessageList";
import { Composer } from "@/components/ari/Composer";
import { HarnessBar } from "@/components/ari/HarnessBar";
import { ReviewTray } from "@/components/ari/ReviewTray";
import { useAriStore } from "@/stores/ariStore";
import { useAriChat } from "@/hooks/use-ari-chat";
import { capabilityIdsFor, type AriProduct } from "@shared/ari/capabilities";

interface AriWorkspaceProps {
  product: AriProduct;
  /**
   * "sidebar" when the surrounding app shell already offers chat history,
   * theme and sign-out in its left panel.
   */
  shell?: "sidebar" | "standalone";
}

/**
 * The chat surface shared by the ARIbots assistant and the Ari AMR assistant.
 *
 * An empty conversation puts the question box in the middle of the page with
 * the skills under it. Once there are messages the box moves to the bottom and
 * the conversation takes the page. The box stays mounted through that change,
 * so focus and a recording in progress are not lost.
 */
export function AriWorkspace({ product, shell = "standalone" }: AriWorkspaceProps) {
  useEffect(() => {
    recordEvent("page_view", { section: "aribot" });
    recordEvent("chat_opened", { specialty: undefined });
  }, []);

  const meQuery = useQuery({ queryKey: ["/api/ari/me"], retry: false });

  const setCapability = useAriStore((s) => s.setCapability);
  const query = useAriStore((s) => s.draft);
  const setQuery = useAriStore((s) => s.setDraft);

  // The harness: send and stop, retries, follow-ups and background reviews.
  // An answer keeps arriving in its own conversation if the clinician
  // switches chat, and reviews run to the side while the box stays free.
  const chat = useAriChat(product);
  const { mode, messages, streaming } = chat;

  const handleClearScratch = useCallback(() => {
    setQuery("");
  }, [setQuery]);

  const openReport = useCallback((messageId: string) => {
    document
      .querySelector(`[data-testid="message-assistant-${messageId}"]`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  // Cmd/Ctrl+1-9 pins one of this product's skills.
  useEffect(() => {
    const ids = capabilityIdsFor(product);
    function onKey(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey)) return;
      const num = Number(e.key);
      if (!Number.isInteger(num) || num < 1 || num > ids.length) return;
      e.preventDefault();
      setCapability(ids[num - 1]);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [product, setCapability]);

  if (meQuery.isLoading) {
    return (
      <div className="flex h-full items-center justify-center" data-testid="loader-ari-me">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const empty = messages.length === 0;

  return (
    <div
      className="relative flex h-full flex-col overflow-hidden bg-background"
      data-testid="page-aribot"
      data-mode={mode}
    >
      <TopBar onClear={handleClearScratch} shell={shell} />
      <div className="flex min-h-0 flex-1 flex-col">
        <div
          className={cn(
            "overflow-y-auto",
            empty ? "flex min-h-0 flex-[1_1_0] flex-col justify-end" : "flex-1"
          )}
          data-testid="region-ari-conversation"
        >
          <div className="mx-auto w-full max-w-3xl">
            {empty ? (
              <ChatGreeting product={product} />
            ) : (
              <MessageList
                messages={messages}
                streaming={streaming}
                product={product}
                onFollowup={chat.sendFollowup}
                onRetry={chat.retry}
                onReview={chat.reviewAnswer}
                reviewKindsFor={chat.reviewKindsFor}
              />
            )}
          </div>
        </div>

        <ReviewTray
          reviews={chat.reviews}
          onCancel={chat.cancelReview}
          onDismiss={chat.dismissReview}
          onOpenReport={openReport}
          onRerun={chat.rerunReview}
        />

        <div className={cn("mx-auto w-full max-w-3xl px-4", empty ? "pb-0" : "pb-3")}>
          <Composer
            query={query}
            setQuery={setQuery}
            onSend={chat.send}
            onAbort={chat.stop}
            streaming={streaming}
            product={product}
          />
          <HarnessBar
            product={product}
            mode={mode}
            primary={chat.capability}
            additional={chat.additionalCapabilities}
            onRemove={chat.toggleCapability}
            context={chat.context}
            reviewSubject={chat.reviewSubject}
            onStartReview={chat.reviewFromBar}
            runningReviews={chat.runningReviews}
          />
        </div>

        {empty && (
          <div className="min-h-0 flex-[1.5_1_0] overflow-y-auto">
            <div className="mx-auto w-full max-w-3xl px-4 pb-6">
              <SkillChips product={product} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
