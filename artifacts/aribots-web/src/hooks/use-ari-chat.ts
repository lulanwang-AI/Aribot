import { useCallback, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  harnessFor,
  isActiveCapability,
  productOf,
  type AriCapabilityId,
  type AriProduct,
  type AriReviewKind,
} from "@shared/ari/capabilities";
import { fetchAriContext, type AriContext } from "@/lib/ariApi";
import {
  briefFromAnswer,
  cancelReview,
  dismissReview,
  retryChatTurn,
  sendChatTurn,
  startReview,
  stopChatTurn,
  useAriRuntime,
} from "@/lib/ariChat";
import { useAriStore, type AriReviewTask } from "@/stores/ariStore";
import { useToast } from "@/hooks/use-toast";

/**
 * Everything a chat page needs from the harness: send and stop, retry,
 * follow-ups, and background reviews. Both Ari products use it; `product`
 * decides which capability set the conversation draws on.
 */
export function useAriChat(product: AriProduct, enabled = true) {
  const { toast } = useToast();
  const activeTabId = useAriStore((s) => s.activeTabId);
  const mode = useAriStore((s) => s.mode);
  const capability = useAriStore((s) => s.capability);
  const additionalCapabilities = useAriStore((s) => s.additionalCapabilities);
  const setCapability = useAriStore((s) => s.setCapability);
  const toggleCapability = useAriStore((s) => s.toggleCapability);
  const messages = useAriStore((s) => s.messages);
  const reviews = useAriStore((s) => s.reviews);
  const draft = useAriStore((s) => s.draft);

  const streaming = useAriRuntime((s) => !!s.streams[activeTabId]);

  // The two products share saved conversations. A conversation that pinned a
  // skill from the other product falls back to automatic selection here.
  useEffect(() => {
    if (!enabled) return;
    const foreign = (id: AriCapabilityId) =>
      !isActiveCapability(id) || productOf(id) !== product;
    if (capability && foreign(capability)) {
      setCapability(null);
      return;
    }
    for (const id of additionalCapabilities) {
      if (foreign(id)) toggleCapability(id);
    }
  }, [enabled, product, activeTabId, capability, additionalCapabilities, setCapability, toggleCapability]);

  const contextQuery = useQuery<AriContext>({
    queryKey: ["/api/ari/context"],
    queryFn: fetchAriContext,
    enabled,
    retry: false,
    staleTime: 60_000,
  });

  const send = useCallback(() => {
    sendChatTurn({ product });
  }, [product]);

  const sendFollowup = useCallback(
    (question: string) => {
      sendChatTurn({ product, text: question });
    },
    [product]
  );

  const stop = useCallback(() => stopChatTurn(activeTabId), [activeTabId]);

  const retry = useCallback(
    (assistantId: string) => {
      retryChatTurn(activeTabId, assistantId, product);
    },
    [activeTabId, product]
  );

  const launch = useCallback(
    (kind: AriReviewKind, title: string, brief: string) => {
      const result = startReview(activeTabId, {
        kind,
        title,
        brief,
        product,
        capability,
        startedBy: "clinician",
      });
      if (!result.ok) {
        toast({ title: "Review not started", description: result.reason });
      }
    },
    [activeTabId, product, capability, toast]
  );

  // The question a review started from the bar would work on: what is being
  // typed, or failing that the last question asked.
  const reviewSubject = useMemo(() => {
    if (draft.trim()) return draft.trim();
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === "user") return messages[i].content.trim();
    }
    return "";
  }, [draft, messages]);

  const reviewFromBar = useCallback(
    (kind: AriReviewKind) => {
      if (!reviewSubject) return;
      launch(kind, reviewSubject, reviewSubject);
    },
    [launch, reviewSubject]
  );

  /** Review an answer already on screen. */
  const reviewAnswer = useCallback(
    (assistantId: string, kind: AriReviewKind) => {
      const idx = messages.findIndex((m) => m.id === assistantId);
      if (idx === -1) return;
      let question = "";
      for (let i = idx - 1; i >= 0; i -= 1) {
        if (messages[i].role === "user") {
          question = messages[i].content;
          break;
        }
      }
      if (!question) return;
      launch(kind, question, briefFromAnswer(question, messages[idx].content));
    },
    [launch, messages]
  );

  const rerunReview = useCallback(
    (review: AriReviewTask) => {
      dismissReview(activeTabId, review.id);
      launch(review.kind, review.title, review.brief);
    },
    [activeTabId, launch]
  );

  const dismiss = useCallback(
    (id: string) => dismissReview(activeTabId, id),
    [activeTabId]
  );

  // The reviews offered on an answer follow the skill that answered it.
  const reviewKindsFor = useCallback(
    (answerCapability: AriCapabilityId | null | undefined): AriReviewKind[] =>
      harnessFor(
        answerCapability && isActiveCapability(answerCapability)
          ? answerCapability
          : capability
      ).reviews,
    [capability]
  );

  return {
    product,
    mode,
    capability,
    additionalCapabilities,
    toggleCapability,
    messages,
    reviews,
    streaming,
    context: contextQuery.data,
    send,
    sendFollowup,
    stop,
    retry,
    reviewSubject,
    reviewFromBar,
    reviewAnswer,
    rerunReview,
    cancelReview,
    dismissReview: dismiss,
    reviewKindsFor,
    runningReviews: reviews.filter((r) => r.status === "running").length,
  };
}

export type AriChat = ReturnType<typeof useAriChat>;
