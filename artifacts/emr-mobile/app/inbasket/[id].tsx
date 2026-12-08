import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef } from "react";
import { StyleSheet, Text } from "react-native";

import { Body, Button, Card, Chip, ErrorText, KeyValue, Loading, Row, Screen, fonts } from "@/components/ui";
import { useColors } from "@/hooks/useColors";
import { emrApi, formatDateTime, priorityTone, titleCase, usePatients, type InBasketMessage } from "@/lib/emr";

const LISTS = { queryKey: ["inbasket", "list"] as const };
type Snapshot = [QueryKey, InBasketMessage[] | undefined][];

export default function MessageScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const patients = usePatients();

  function findCached(): InBasketMessage | undefined {
    for (const [, rows] of queryClient.getQueriesData<InBasketMessage[]>(LISTS)) {
      const hit = Array.isArray(rows) ? rows.find((m) => m.id === id) : undefined;
      if (hit) return hit;
    }
    return undefined;
  }

  // The folder the user came from already holds the message. There is no
  // single-message endpoint, so a cold open (deep link, reload) reads the
  // unfiltered list once.
  const messageQuery = useQuery({
    queryKey: ["inbasket", "message", id],
    queryFn: async () => (await emrApi.inbasket()).find((m) => m.id === id) ?? null,
    enabled: Boolean(id),
    initialData: () => findCached(),
    // The cached row is as fresh as the folder it came from, so a message
    // opened from a list that just loaded is not downloaded again.
    initialDataUpdatedAt: () =>
      queryClient
        .getQueryCache()
        .findAll(LISTS)
        .find((q) => Array.isArray(q.state.data) && (q.state.data as InBasketMessage[]).some((m) => m.id === id))?.state.dataUpdatedAt,
  });
  const message = messageQuery.data ?? undefined;
  const markedRef = useRef(false);

  /** Writes one message into every cached folder and the detail entry. */
  function writeEverywhere(updated: InBasketMessage) {
    queryClient.setQueriesData<InBasketMessage[]>(LISTS, (prev) => (Array.isArray(prev) ? prev.map((m) => (m.id === updated.id ? updated : m)) : prev));
    queryClient.setQueryData(["inbasket", "message", updated.id], updated);
  }

  /**
   * Optimistic update that cannot be overwritten by a slower refetch: in-flight
   * in-basket reads are cancelled first, and the previous cache comes back if
   * the server refuses the change.
   */
  async function optimistic(patch: Partial<InBasketMessage>): Promise<{ lists: Snapshot; detail: InBasketMessage | null | undefined }> {
    await queryClient.cancelQueries({ queryKey: ["inbasket"] });
    const lists = queryClient.getQueriesData<InBasketMessage[]>(LISTS);
    const detail = queryClient.getQueryData<InBasketMessage | null>(["inbasket", "message", id]);
    const current = detail ?? findCached();
    if (current) writeEverywhere({ ...current, ...patch });
    return { lists, detail };
  }

  function rollback(context: { lists: Snapshot; detail: InBasketMessage | null | undefined } | undefined) {
    if (!context) return;
    for (const [key, rows] of context.lists) queryClient.setQueryData(key, rows);
    queryClient.setQueryData(["inbasket", "message", id], context.detail);
  }

  function settle() {
    void queryClient.invalidateQueries({ queryKey: ["inbasket"] });
  }

  const markRead = useMutation({
    mutationFn: () => emrApi.markRead(id!, true),
    onMutate: () => optimistic({ read: true }),
    onError: (_err, _vars, context) => {
      rollback(context);
      markedRef.current = false;
    },
    onSuccess: writeEverywhere,
    onSettled: settle,
  });
  const setStatus = useMutation({
    mutationFn: (status: "open" | "done") => emrApi.setMessageStatus(id!, status),
    onMutate: (status) => optimistic({ status }),
    onError: (_err, _vars, context) => rollback(context),
    onSuccess: writeEverywhere,
    onSettled: settle,
  });

  const unread = Boolean(message && !message.read);
  useEffect(() => {
    if (unread && !markedRef.current) {
      markedRef.current = true;
      markRead.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unread]);

  const patient = message?.patientId ? patients.byId.get(message.patientId) : undefined;

  return (
    <Screen
      back
      title={message?.subject ?? "Message"}
      subtitle={message ? `From ${message.fromName}` : undefined}
      onRefresh={() => messageQuery.refetch()}
      refreshing={messageQuery.isRefetching}
      testID="screen-message"
    >
      <ErrorText error={messageQuery.error} onRetry={() => messageQuery.refetch()} testID="text-message-load-error" />
      <ErrorText error={setStatus.error || markRead.error} />
      {messageQuery.isPending ? <Loading /> : null}
      {messageQuery.isSuccess && !message ? <Body muted>This message is no longer in the in-basket.</Body> : null}
      {message ? (
        <>
          <Row>
            <Chip label={titleCase(message.category)} />
            <Chip label={titleCase(message.priority)} tone={priorityTone(message.priority)} />
            <Chip label={message.status === "done" ? "Done" : "Open"} tone={message.status === "done" ? "good" : "primary"} testID="chip-message-status" />
          </Row>
          <Card>
            <KeyValue k="To" v={message.toName} />
            <KeyValue k="Received" v={formatDateTime(message.createdAt)} />
            {patient ? <KeyValue k="Patient" v={`${patient.name} · MRN ${patient.patientId}`} /> : null}
          </Card>
          <Card>
            <Text style={[styles.body, { color: c.foreground }]}>{message.body}</Text>
          </Card>
          {patient ? <Button label="Open the chart" variant="outline" icon="user" onPress={() => router.push(`/patient/${patient.id}`)} testID="button-open-chart" /> : null}
          {message.status === "open" ? (
            <Button label="Mark done" icon="check" onPress={() => setStatus.mutate("done")} loading={setStatus.isPending} testID="button-mark-done" />
          ) : (
            <Button label="Reopen" variant="outline" icon="rotate-ccw" onPress={() => setStatus.mutate("open")} loading={setStatus.isPending} testID="button-reopen" />
          )}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { fontSize: 15, fontFamily: fonts.regular, lineHeight: 23 },
});
