import Feather from "@expo/vector-icons/Feather";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Card, Chip, ErrorText, ListRow, Screen, SectionState, SectionTitle, fonts } from "@/components/ui";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/lib/auth";
import { appointmentTone, emrApi, encounterTone, formatDateTime, formatISODate, formatTime, patientLine, shiftISODate, titleCase, todayISO, usePatients, useRefetchOnFocus } from "@/lib/emr";

export default function TodayScreen() {
  const c = useColors();
  const { user } = useAuth();
  const [date, setDate] = useState(todayISO());
  const appointments = useQuery({ queryKey: ["appointments", date], queryFn: () => emrApi.appointments(date), placeholderData: keepPreviousData });
  const encounters = useQuery({ queryKey: ["encounters"], queryFn: emrApi.encounters });
  const patients = usePatients();

  function refresh() {
    void appointments.refetch();
    void encounters.refetch();
    void patients.refetch();
  }
  useRefetchOnFocus(refresh);

  const isToday = date === todayISO();
  // While the next day loads, yesterday's rows stay visible but dimmed and are
  // not presented as that day's schedule.
  const showingOtherDay = appointments.isPlaceholderData;
  const openEncounters = (encounters.data ?? []).filter((e) => e.status !== "closed").slice(0, 6);

  return (
    <Screen
      title={isToday ? "Today" : "Schedule"}
      subtitle={user?.name ? `${user.name} · ${formatISODate(date)}` : formatISODate(date)}
      onRefresh={refresh}
      refreshing={appointments.isRefetching || encounters.isRefetching}
      right={
        <View style={styles.dateNav}>
          <Pressable onPress={() => setDate(shiftISODate(date, -1))} style={[styles.navBtn, { borderColor: c.border }]} accessibilityLabel="Previous day" testID="button-prev-day">
            <Feather name="chevron-left" size={18} color={c.foreground} />
          </Pressable>
          <Pressable onPress={() => setDate(todayISO())} style={[styles.navBtn, { borderColor: c.border }]} accessibilityLabel="Today" testID="button-today">
            <Text style={[styles.navText, { color: c.primary }]}>Today</Text>
          </Pressable>
          <Pressable onPress={() => setDate(shiftISODate(date, 1))} style={[styles.navBtn, { borderColor: c.border }]} accessibilityLabel="Next day" testID="button-next-day">
            <Feather name="chevron-right" size={18} color={c.foreground} />
          </Pressable>
        </View>
      }
      testID="screen-today"
    >
      <ErrorText error={patients.error} onRetry={() => patients.refetch()} testID="text-patients-error" />
      <SectionTitle>Appointments</SectionTitle>
      <SectionState
        query={appointments}
        isEmpty={(appointments.data ?? []).length === 0 && !showingOtherDay}
        emptyText={`Nothing booked for ${formatISODate(date)}.`}
        emptyIcon="calendar"
        what="the schedule"
        testID="section-appointments"
      />
      {appointments.isSuccess ? (
        (appointments.data ?? []).map((a) => {
          const p = patients.byId.get(a.patientId);
          return (
            <Card key={a.id} style={showingOtherDay ? { opacity: 0.4 } : undefined} onPress={() => router.push(`/patient/${a.patientId}`)} testID={`row-appointment-${a.id}`}>
              <View style={styles.apptRow}>
                <View style={[styles.time, { backgroundColor: c.primarySoft }]}>
                  <Text style={[styles.timeText, { color: c.primary }]}>{formatTime(a.appointmentTime)}</Text>
                  <Text style={[styles.duration, { color: c.primary }]}>{a.duration} min</Text>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.apptName, { color: c.foreground }]}>{p?.name ?? (patients.isPending ? "Loading patient" : "Patient")}</Text>
                  {p ? <Text style={[styles.apptMeta, { color: c.mutedForeground }]}>{patientLine(p)}</Text> : null}
                  <Text style={[styles.apptReason, { color: c.foreground }]}>{a.reason}</Text>
                  <Text style={[styles.apptMeta, { color: c.mutedForeground }]}>
                    {a.provider} · {a.department} · {titleCase(a.visitType)}
                  </Text>
                </View>
                <Chip label={titleCase(a.status)} tone={appointmentTone(a.status)} small />
              </View>
            </Card>
          );
        })
      ) : null}

      <SectionTitle>Open encounters</SectionTitle>
      <SectionState query={encounters} isEmpty={openEncounters.length === 0} emptyText="No open encounters." emptyIcon="file-text" what="open encounters" testID="section-encounters" />
      {encounters.isSuccess ? (
        openEncounters.map((e) => (
          <ListRow
            key={e.id}
            title={patients.byId.get(e.patientId)?.name ?? "Patient"}
            subtitle={`${titleCase(e.encounterType)} · ${e.reason}`}
            meta={`${e.provider} · ${formatDateTime(e.encounterDate)}`}
            badge={titleCase(e.status)}
            badgeTone={encounterTone(e.status)}
            onPress={() => router.push(`/encounter/${e.id}`)}
            testID={`row-encounter-${e.id}`}
          />
        ))
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  dateNav: { flexDirection: "row", gap: 6 },
  navBtn: { minWidth: 34, height: 34, paddingHorizontal: 8, borderRadius: 17, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  navText: { fontSize: 12, fontFamily: fonts.semibold },
  apptRow: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  time: { width: 72, borderRadius: 10, paddingVertical: 8, alignItems: "center" },
  timeText: { fontSize: 14, fontFamily: fonts.bold },
  duration: { fontSize: 11, fontFamily: fonts.medium, marginTop: 2 },
  apptName: { fontSize: 15, fontFamily: fonts.semibold },
  apptMeta: { fontSize: 12, fontFamily: fonts.regular },
  apptReason: { fontSize: 13, fontFamily: fonts.medium, marginTop: 2 },
});
