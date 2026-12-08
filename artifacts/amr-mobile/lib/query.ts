import { focusManager } from "@tanstack/react-query";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import { AppState, Platform, type AppStateStatus } from "react-native";

/**
 * React Query only knows about window focus in a browser. On a phone the
 * equivalent is the app returning to the foreground, so this forwards
 * AppState to the focus manager and stale queries refetch when the clinician
 * comes back to the app.
 */
export function useAppFocusRefetch() {
  useEffect(() => {
    if (Platform.OS === "web") return;
    const onChange = (status: AppStateStatus) => focusManager.setFocused(status === "active");
    const sub = AppState.addEventListener("change", onChange);
    return () => sub.remove();
  }, []);
}

/**
 * Refetches when a screen regains focus (coming back from a detail screen or
 * switching tabs), skipping the first focus because the query has just
 * mounted and fetched on its own.
 */
export function useRefetchOnFocus(refetch: () => unknown) {
  const first = useRef(true);
  const latest = useRef(refetch);
  useEffect(() => {
    latest.current = refetch;
  }, [refetch]);
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false;
        return;
      }
      latest.current();
    }, []),
  );
}
