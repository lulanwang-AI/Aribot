import { apiGet } from "./api";

export interface MobileEvent {
  id: string;
  title: string;
  date: number | string;
  location?: string;
  type?: string;
  cmeCredits?: number;
  rsvps?: string[];
}

/** Shared by Home and the Events tab so `/events` is fetched and cached once. */
export const EVENTS_QUERY = {
  queryKey: ["events"] as const,
  queryFn: () => apiGet<MobileEvent[]>("/api/mobile/events"),
  staleTime: 60000,
};
