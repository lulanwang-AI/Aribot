import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Body, Button, Card, Chip, ErrorText, KeyValue, ListRow, Loading, Row, Screen, SectionState, SectionTitle, Select, fonts } from "@/components/ui";
import { useColors } from "@/hooks/useColors";
import { emrApi, encounterTone, formatDate, formatDateTime, patientLine, severityTone, titleCase, useRefetchOnFocus, vitalSummary, type Patient } from "@/lib/emr";

type Tab = "summary" | "encounters" | "notes";

export default function PatientScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("summary");
  const enabled = Boolean(id);
  const patient = useQuery({
    queryKey: ["patient", id],
    queryFn: () => emrApi.patient(id!),
    enabled,
    // The panel list already holds the full demographic record: paint the
    // header from it at once and refresh in the background.
    placeholderData: () => queryClient.getQueryData<Patient[]>(["patients"])?.find((x) => x.id === id),
  });
  const problems = useQuery({ queryKey: ["patient", id, "problems"], queryFn: () => emrApi.problems(id!), enabled });
  const medications = useQuery({ queryKey: ["patient", id, "medications"], queryFn: () => emrApi.medications(id!), enabled });
  const allergies = useQuery({ queryKey: ["patient", id, "allergies"], queryFn: () => emrApi.allergies(id!), enabled });
  const vitals = useQuery({ queryKey: ["patient", id, "vitals"], queryFn: () => emrApi.vitals(id!), enabled });
  // Encounters and notes are only needed for their counts and tabs; they load
  // in parallel with the clinical summary rather than blocking it.
  const encounters = useQuery({ queryKey: ["patient", id, "encounters"], queryFn: () => emrApi.patientEncounters(id!), enabled });
  const notes = useQuery({ queryKey: ["patient", id, "notes"], queryFn: () => emrApi.patientNotes(id!), enabled });
  const p = patient.data;
  const all = [patient, problems, medications, allergies, vitals, encounters, notes];

  function refreshAll() {
    for (const q of all) void q.refetch();
  }
  useRefetchOnFocus(refreshAll);

  const latestVital = [...(vitals.data ?? [])].sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime())[0];
  const activeProblems = (problems.data ?? []).filter((x) => x.status !== "resolved");
  const activeMeds = (medications.data ?? []).filter((m) => m.status === "active");
  const allergyCount = allergies.data?.length ?? 0;
  const count = (q: { isSuccess: boolean; data?: unknown[] }) => (q.isSuccess ? ` (${q.data?.length ?? 0})` : "");

  return (
    <Screen
      back
      title={p?.name ?? "Patient"}
      subtitle={p ? `${patientLine(p)} · DOB ${formatDate(p.dateOfBirth)}` : undefined}
      onRefresh={refreshAll}
      refreshing={all.some((q) => q.isRefetching)}
      testID="screen-patient"
    >
      {!p ? <ErrorText error={patient.error} onRetry={() => patient.refetch()} /> : null}
      {patient.isPending && !p ? <Loading label="Opening the chart" /> : null}
      {p ? (
        <>
          <Row>
            <Chip label={titleCase(p.status)} tone={p.status === "active" ? "good" : "muted"} />
            {/* "NKDA" is a clinical claim: only after the allergy list loaded and is empty. */}
            {allergies.isSuccess ? (
              allergyCount ? (
                <Chip label={`${allergyCount} allerg${allergyCount === 1 ? "y" : "ies"}`} tone="bad" testID="chip-allergies" />
              ) : (
                <Chip label="NKDA" tone="good" testID="chip-allergies" />
              )
            ) : allergies.isError ? (
              <Chip label="Allergies unavailable" tone="warn" testID="chip-allergies" />
            ) : (
              <Chip label="Checking allergies" tone="muted" testID="chip-allergies" />
            )}
          </Row>
          <Row>
            <View style={{ flex: 1 }}>
              <Button label="Ask Ari about this chart" icon="message-circle" onPress={() => router.push({ pathname: "/(tabs)/ari", params: { patientId: p.id } })} testID="button-ask-ari" />
            </View>
            <View style={{ flex: 1 }}>
              <Button label="New note" variant="outline" icon="edit-3" onPress={() => router.push({ pathname: "/note/new", params: { patientId: p.id } })} testID="button-new-note" />
            </View>
          </Row>

          <Select
            options={[
              { value: "summary", label: "Summary" },
              { value: "encounters", label: `Encounters${count(encounters)}` },
              { value: "notes", label: `Notes${count(notes)}` },
            ]}
            value={tab}
            onChange={setTab}
            testID="select-chart-tab"
          />

          {tab === "summary" ? (
            <>
              <SectionTitle>Latest vitals</SectionTitle>
              <SectionState query={vitals} isEmpty={!latestVital} emptyText="No vitals recorded." emptyIcon="activity" what="vitals" testID="section-vitals" />
              {vitals.isSuccess && latestVital ? (
                <Card testID="card-vitals">
                  <Body>{vitalSummary(latestVital)}</Body>
                  <Body muted>Recorded {formatDateTime(latestVital.recordedAt)}</Body>
                </Card>
              ) : null}

              <SectionTitle>Problems</SectionTitle>
              <SectionState query={problems} isEmpty={activeProblems.length === 0} emptyText="No active problems." emptyIcon="check-circle" what="the problem list" testID="section-problems" />
              {activeProblems.map((x) => (
                <Card key={x.id}>
                  <View style={styles.lineHead}>
                    <Text style={[styles.lineTitle, { color: c.foreground }]}>{x.name}</Text>
                    {x.severity ? <Chip label={titleCase(x.severity)} tone={severityTone(x.severity)} small /> : null}
                  </View>
                  <Text style={[styles.lineMeta, { color: c.mutedForeground }]}>
                    {[x.icd10Code, titleCase(x.status), x.onsetDate ? `since ${formatDate(x.onsetDate)}` : null].filter(Boolean).join(" · ")}
                  </Text>
                  {x.notes ? <Body muted>{x.notes}</Body> : null}
                </Card>
              ))}

              <SectionTitle>Medications</SectionTitle>
              <SectionState query={medications} isEmpty={activeMeds.length === 0} emptyText="No active medications." emptyIcon="package" what="medications" testID="section-medications" />
              {activeMeds.map((m) => (
                <Card key={m.id}>
                  <Text style={[styles.lineTitle, { color: c.foreground }]}>
                    {m.name} <Text style={{ color: c.mutedForeground }}>{m.dosage}</Text>
                  </Text>
                  <Text style={[styles.lineMeta, { color: c.mutedForeground }]}>
                    {[m.frequency, titleCase(m.route), m.prescribedBy ? `by ${m.prescribedBy}` : null].filter(Boolean).join(" · ")}
                  </Text>
                  {m.instructions ? <Body muted>{m.instructions}</Body> : null}
                </Card>
              ))}

              <SectionTitle>Allergies</SectionTitle>
              <SectionState query={allergies} isEmpty={allergyCount === 0} emptyText="No known drug allergies." emptyIcon="shield" what="allergies" testID="section-allergies" />
              {(allergies.data ?? []).map((a) => (
                <Card key={a.id} tone={a.severity === "severe" || a.severity === "life-threatening" ? "bad" : "default"}>
                  <View style={styles.lineHead}>
                    <Text style={[styles.lineTitle, { color: c.foreground }]}>{a.allergen}</Text>
                    <Chip label={titleCase(a.severity)} tone={severityTone(a.severity)} small />
                  </View>
                  <Text style={[styles.lineMeta, { color: c.mutedForeground }]}>{[titleCase(a.allergyType), a.reaction].filter(Boolean).join(" · ")}</Text>
                </Card>
              ))}
            </>
          ) : null}

          {tab === "encounters" ? (
            <>
              <SectionTitle>Encounters</SectionTitle>
              <SectionState query={encounters} isEmpty={(encounters.data ?? []).length === 0} emptyText="No encounters on record." emptyIcon="file-text" what="encounters" testID="section-encounters" />
              {(encounters.data ?? []).map((e) => (
                <ListRow
                  key={e.id}
                  title={`${titleCase(e.encounterType)} · ${e.reason}`}
                  subtitle={`${e.provider}${e.department ? ` · ${e.department}` : ""}`}
                  meta={formatDateTime(e.encounterDate)}
                  badge={titleCase(e.status)}
                  badgeTone={encounterTone(e.status)}
                  onPress={() => router.push(`/encounter/${e.id}`)}
                  testID={`row-encounter-${e.id}`}
                />
              ))}
            </>
          ) : null}

          {tab === "notes" ? (
            <>
              <SectionTitle>Clinical notes</SectionTitle>
              <SectionState query={notes} isEmpty={(notes.data ?? []).length === 0} emptyText="No notes yet. Start one with Ari." emptyIcon="edit-3" what="notes" testID="section-notes" />
              {[...(notes.data ?? [])]
                .sort((a, b) => new Date(b.updatedAt ?? b.createdAt ?? 0).getTime() - new Date(a.updatedAt ?? a.createdAt ?? 0).getTime())
                .map((n) => (
                  <ListRow
                    key={n.id}
                    title={n.title}
                    subtitle={`${titleCase(n.noteType)} · ${n.author}${n.aiAssisted ? " · Ari-assisted" : ""}`}
                    meta={formatDateTime(n.updatedAt ?? n.createdAt)}
                    badge={n.status === "signed" ? "Signed" : "Draft"}
                    badgeTone={n.status === "signed" ? "good" : "warn"}
                    onPress={() => router.push(`/note/${n.id}`)}
                    testID={`row-note-${n.id}`}
                  />
                ))}
            </>
          ) : null}

          <Card>
            <KeyValue k="MRN" v={p.patientId} />
            <KeyValue k="Date of birth" v={formatDate(p.dateOfBirth)} />
            <KeyValue k="Registered" v={formatDate(p.createdAt)} />
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  lineHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  lineTitle: { fontSize: 15, fontFamily: fonts.semibold, flex: 1 },
  lineMeta: { fontSize: 12, fontFamily: fonts.regular },
});
