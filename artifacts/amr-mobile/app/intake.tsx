import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { Body, Button, Card, Chip, ErrorText, Field, Input, KeyValue, Loading, Row, Screen, SectionTitle, Select, Toggle, fonts } from "@/components/ui";
import { useColors } from "@/hooks/useColors";
import { CATEGORY_ORDER, SETTING_LABELS, SEVERITY_LABELS, amrApi, caseKeys, formatPercent, type CareSetting, type DrugAllergy, type Intake, type Severity } from "@/lib/amr";
import { useAuth } from "@/lib/auth";

const ALLERGY_SEVERITIES: { value: DrugAllergy["severity"]; label: string }[] = [
  { value: "intolerance", label: "Intolerance" },
  { value: "mild_rash", label: "Mild rash" },
  { value: "urticaria", label: "Urticaria" },
  { value: "anaphylaxis", label: "Anaphylaxis" },
  { value: "sjs_ten", label: "SJS / TEN" },
  { value: "dress", label: "DRESS" },
];

type Parsed = { kind: "empty" } | { kind: "invalid" } | { kind: "ok"; value: number };

/**
 * Strict numeric parse: digits with an optional decimal part and nothing
 * else. "45 mL", "~60" or "1e2" are rejected instead of being read as a
 * number or silently dropped.
 */
function parseNumber(raw: string): Parsed {
  const text = raw.trim();
  if (text === "") return { kind: "empty" };
  if (!/^\d{1,4}([.,]\d{1,2})?$/.test(text)) return { kind: "invalid" };
  return { kind: "ok", value: Number(text.replace(",", ".")) };
}

/** Validates one dosing field; returns the value or the message to show under it. */
function checkNumber(raw: string, opts: { label: string; unit: string; min: number; max: number; required: boolean }): { value?: number; error?: string } {
  const parsed = parseNumber(raw);
  if (parsed.kind === "empty") return opts.required ? { error: `${opts.label} is required for dosing.` } : {};
  if (parsed.kind === "invalid") return { error: `Enter ${opts.label.toLowerCase()} as a number only, for example ${opts.min < 1 ? "0.5" : String(Math.round((opts.min + opts.max) / 4))}.` };
  if (parsed.value < opts.min || parsed.value > opts.max) return { error: `${opts.label} must be between ${opts.min} and ${opts.max} ${opts.unit}.` };
  return { value: parsed.value };
}

function checkOnset(raw: string): string | undefined {
  const text = raw.trim();
  if (text === "") return undefined;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return "Use the format YYYY-MM-DD.";
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (date.getUTCMonth() !== Number(match[2]) - 1 || date.getUTCDate() !== Number(match[3])) return "That date does not exist.";
  if (date.getTime() > Date.now() + 24 * 60 * 60 * 1000) return "Onset cannot be in the future.";
  return undefined;
}

export default function IntakeScreen() {
  const c = useColors();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const reference = useQuery({ queryKey: caseKeys.reference, queryFn: amrApi.reference, staleTime: Infinity });

  const [patientLabel, setPatientLabel] = useState("");
  const [mrn, setMrn] = useState("");
  const [ward, setWard] = useState("");
  const [assignedTo, setAssignedTo] = useState(user?.name ?? "");
  const [intake, setIntake] = useState<Intake | null>(null);
  const [age, setAge] = useState("");
  const [weight, setWeight] = useState("");
  const [crcl, setCrcl] = useState("");
  const [antibiotics, setAntibiotics] = useState("");
  const [allergyAgent, setAllergyAgent] = useState("");
  const [allergyReaction, setAllergyReaction] = useState("");
  const [allergySeverity, setAllergySeverity] = useState<DrugAllergy["severity"]>("mild_rash");

  useEffect(() => {
    if (reference.data && !intake) {
      setIntake(JSON.parse(JSON.stringify(reference.data.emptyIntake)) as Intake);
    }
  }, [reference.data, intake]);

  const categories = useMemo(() => {
    const syndromes = reference.data?.syndromes ?? [];
    const names = Array.from(new Set(syndromes.map((s) => s.category)));
    names.sort((a, b) => {
      const ai = CATEGORY_ORDER.indexOf(a);
      const bi = CATEGORY_ORDER.indexOf(b);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi) || a.localeCompare(b);
    });
    return names.map((name) => ({ name, syndromes: syndromes.filter((s) => s.category === name) }));
  }, [reference.data]);

  function patch(partial: Partial<Intake>) {
    setIntake((prev) => (prev ? { ...prev, ...partial } : prev));
  }
  function patchClinical(partial: Partial<Intake["clinical"]>) {
    setIntake((prev) => (prev ? { ...prev, clinical: { ...prev.clinical, ...partial } } : prev));
  }

  const ageCheck = checkNumber(age, { label: "Age", unit: "years", min: 0.1, max: 120, required: true });
  const weightCheck = checkNumber(weight, { label: "Weight", unit: "kg", min: 0.5, max: 400, required: true });
  // Optional, but if anything is typed it has to be a usable number: an
  // unparsable value must never fall through to "normal renal function".
  const crclCheck = checkNumber(crcl, { label: "Creatinine clearance", unit: "mL/min", min: 0, max: 250, required: false });
  const onsetError = intake ? checkOnset(intake.symptoms.onsetDate ?? "") : undefined;

  function buildIntake(): Intake | null {
    if (!intake) return null;
    if (ageCheck.value === undefined || weightCheck.value === undefined || crclCheck.error) return null;
    return {
      ...intake,
      antibioticsLast90Days: antibiotics
        .split(/[,;\n]/)
        .map((s) => s.trim())
        .filter(Boolean),
      clinical: {
        ...intake.clinical,
        ageYears: ageCheck.value,
        weightKg: weightCheck.value,
        creatinineClearance: crclCheck.value,
      },
    };
  }

  const problems: string[] = [];
  if (!patientLabel.trim()) problems.push("Give the case a label (bed, initials or study id).");
  if (!intake?.suspectedSyndromeId) problems.push("Choose the suspected syndrome.");
  if (ageCheck.error) problems.push(ageCheck.error);
  if (weightCheck.error) problems.push(weightCheck.error);
  if (crclCheck.error) problems.push(crclCheck.error);
  if (onsetError) problems.push(`Symptom onset: ${onsetError}`);

  const built = buildIntake();
  // Everything the recommendation depends on, as one string: when it changes,
  // a preview on screen no longer describes the form and is discarded.
  const intakeKey = built ? JSON.stringify(built) : "";

  const preview = useMutation({
    mutationFn: () => {
      if (!built) throw new Error("Complete the intake before previewing.");
      return amrApi.previewEmpiric(built);
    },
  });
  const resetPreview = preview.reset;
  useEffect(() => {
    resetPreview();
  }, [intakeKey, resetPreview]);

  const create = useMutation({
    mutationFn: () => {
      if (!built) throw new Error("Complete the intake before creating the case.");
      return amrApi.createCase({ mrn: mrn.trim(), patientLabel: patientLabel.trim(), ward: ward.trim(), assignedTo: assignedTo.trim(), intake: built });
    },
    onSuccess: (record) => {
      queryClient.setQueryData(caseKeys.detail(record.id), record);
      queryClient.invalidateQueries({ queryKey: caseKeys.lists });
      queryClient.invalidateQueries({ queryKey: caseKeys.metrics });
      router.replace(`/case/${record.id}`);
    },
  });
  const top = preview.data?.regimens[0];

  const selectedSyndrome = reference.data?.syndromes.find((s) => s.id === intake?.suspectedSyndromeId);

  return (
    <Screen back title="New case" subtitle="Screening intake and empiric recommendation" testID="screen-intake">
      <ErrorText error={reference.error} onRetry={() => reference.refetch()} retrying={reference.isFetching} />
      {!intake ? (
        reference.isError ? null : <Loading label="Loading the intake form" />
      ) : (
        <>
          <SectionTitle>Patient</SectionTitle>
          <Card>
            <Field label="Case label" hint="Bed, initials or study id. Avoid the full name.">
              <Input value={patientLabel} onChangeText={setPatientLabel} placeholder="Bed 12, JM" testID="input-label" />
            </Field>
            <Row>
              <View style={{ flex: 1 }}>
                <Field label="MRN">
                  <Input value={mrn} onChangeText={setMrn} placeholder="MRN" autoCapitalize="characters" testID="input-mrn" />
                </Field>
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Ward">
                  <Input value={ward} onChangeText={setWard} placeholder="Ward 4" testID="input-ward" />
                </Field>
              </View>
            </Row>
            <Field label="Assigned to">
              <Input value={assignedTo} onChangeText={setAssignedTo} placeholder="Reviewing clinician" testID="input-assigned" />
            </Field>
          </Card>

          <SectionTitle>Suspected syndrome</SectionTitle>
          <Card>
            {selectedSyndrome ? (
              <>
                <Text style={[styles.selected, { color: c.foreground }]}>{selectedSyndrome.name}</Text>
                <Body muted>{selectedSyndrome.description}</Body>
              </>
            ) : null}
            {categories.map((cat) => (
              <View key={cat.name} style={{ gap: 6 }}>
                <Text style={[styles.category, { color: c.mutedForeground }]}>{cat.name}</Text>
                <Select options={cat.syndromes.map((s) => ({ value: s.id, label: s.name }))} value={intake.suspectedSyndromeId} onChange={(v) => patch({ suspectedSyndromeId: v })} testID={`select-syndrome-${cat.name.toLowerCase().replace(/\s+/g, "-")}`} />
              </View>
            ))}
            <Field label="Source notes">
              <Input value={intake.sourceNotes} onChangeText={(v) => patch({ sourceNotes: v })} placeholder="Imaging, exam findings, suspected focus" multiline testID="input-source-notes" />
            </Field>
          </Card>

          <SectionTitle>Setting and severity</SectionTitle>
          <Card>
            <Field label="Care setting">
              <Select
                options={(Object.keys(SETTING_LABELS) as CareSetting[]).map((v) => ({ value: v, label: SETTING_LABELS[v] }))}
                value={intake.setting}
                onChange={(v) => patch({ setting: v })}
                testID="select-setting"
              />
            </Field>
            <Field label="Severity">
              <Select
                options={(Object.keys(SEVERITY_LABELS) as Severity[]).map((v) => ({ value: v, label: SEVERITY_LABELS[v] }))}
                value={intake.clinical.severity}
                onChange={(v) => patchClinical({ severity: v })}
                testID="select-severity"
              />
            </Field>
            <Field label="Region (selects the antibiogram)">
              <Select options={(reference.data?.regions ?? []).map((r) => ({ value: r.id, label: r.name }))} value={intake.residenceRegionId} onChange={(v) => patch({ residenceRegionId: v })} testID="select-region" />
            </Field>
            <Field label="Symptom onset" hint="YYYY-MM-DD" error={onsetError} testID="field-onset">
              <Input value={intake.symptoms.onsetDate} onChangeText={(v) => patch({ symptoms: { ...intake.symptoms, onsetDate: v } })} placeholder="2026-01-31" autoCapitalize="none" testID="input-onset" />
            </Field>
          </Card>

          <SectionTitle>Dosing parameters</SectionTitle>
          <Card>
            <Row>
              <View style={{ flex: 1 }}>
                <Field label="Age (years)" error={age.trim() ? ageCheck.error : undefined} testID="field-age">
                  <Input value={age} onChangeText={setAge} keyboardType="decimal-pad" placeholder="67" testID="input-age" />
                </Field>
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Weight (kg)" error={weight.trim() ? weightCheck.error : undefined} testID="field-weight">
                  <Input value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder="78" testID="input-weight" />
                </Field>
              </View>
            </Row>
            <Field label="Sex">
              <Select
                options={[
                  { value: "female", label: "Female" },
                  { value: "male", label: "Male" },
                  { value: "other", label: "Other" },
                ]}
                value={intake.clinical.sex}
                onChange={(v) => patchClinical({ sex: v })}
                testID="select-sex"
              />
            </Field>
            <Field label="Creatinine clearance (mL/min)" hint="Leave empty if unknown; doses then assume normal renal function." error={crclCheck.error} testID="field-crcl">
              <Input value={crcl} onChangeText={setCrcl} keyboardType="decimal-pad" placeholder="85" testID="input-crcl" />
            </Field>
            <Toggle label="On dialysis" value={intake.clinical.onDialysis} onChange={(v) => patchClinical({ onDialysis: v })} />
            <Toggle label="Immunosuppressed" value={intake.clinical.immunosuppressed} onChange={(v) => patchClinical({ immunosuppressed: v })} />
            <Toggle label="Neutropenic" value={intake.clinical.neutropenic} onChange={(v) => patchClinical({ neutropenic: v })} />
            <Toggle label="Pregnant" value={intake.clinical.pregnant} onChange={(v) => patchClinical({ pregnant: v })} />
          </Card>

          <SectionTitle>Risk factors</SectionTitle>
          <Card>
            <Field label="Comorbidities">
              <Row>
                {(reference.data?.comorbidities ?? []).map((cm) => {
                  const active = intake.comorbidities.includes(cm.value);
                  return (
                    <Button
                      key={cm.value}
                      label={cm.label}
                      small
                      variant={active ? "primary" : "outline"}
                      onPress={() => patch({ comorbidities: active ? intake.comorbidities.filter((v) => v !== cm.value) : [...intake.comorbidities, cm.value] })}
                      testID={`toggle-comorbidity-${cm.value}`}
                    />
                  );
                })}
              </Row>
            </Field>
            <Field label="Antibiotics in the last 90 days" hint="Comma separated">
              <Input value={antibiotics} onChangeText={setAntibiotics} placeholder="Amoxicillin-clavulanate, ciprofloxacin" testID="input-antibiotics" />
            </Field>
            <Toggle label="Urinary catheter in situ" value={intake.foleyCatheter.present} onChange={(v) => patch({ foleyCatheter: { present: v, days: v ? 3 : undefined } })} testID="toggle-foley" />
            <Toggle label="Tracheostomy" value={intake.tracheostomy.present} onChange={(v) => patch({ tracheostomy: { present: v } })} />
            <Toggle label="Mechanically ventilated" value={intake.ventilator.present} onChange={(v) => patch({ ventilator: { present: v, days: v ? 3 : undefined } })} testID="toggle-ventilator" />
          </Card>

          <SectionTitle>Drug allergies</SectionTitle>
          <Card>
            {intake.allergies.length === 0 ? <Body muted>No drug allergies recorded.</Body> : null}
            {intake.allergies.map((a, i) => (
              <View key={`${a.agentOrClass}-${i}`} style={styles.allergyRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.allergyName, { color: c.foreground }]}>{a.agentOrClass}</Text>
                  <Text style={[styles.allergyMeta, { color: c.mutedForeground }]}>
                    {ALLERGY_SEVERITIES.find((s) => s.value === a.severity)?.label}
                    {a.reaction ? ` · ${a.reaction}` : ""}
                  </Text>
                </View>
                <Button label="Remove" variant="ghost" small onPress={() => patch({ allergies: intake.allergies.filter((_, j) => j !== i) })} />
              </View>
            ))}
            <Field label="Agent or class">
              <Input value={allergyAgent} onChangeText={setAllergyAgent} placeholder="Penicillin" testID="input-allergy-agent" />
            </Field>
            <Field label="Reaction">
              <Input value={allergyReaction} onChangeText={setAllergyReaction} placeholder="Rash after two days" testID="input-allergy-reaction" />
            </Field>
            <Field label="Severity">
              <Select options={ALLERGY_SEVERITIES} value={allergySeverity} onChange={setAllergySeverity} testID="select-allergy-severity" />
            </Field>
            <Button
              label="Add allergy"
              variant="outline"
              small
              icon="plus"
              disabled={!allergyAgent.trim()}
              onPress={() => {
                patch({ allergies: [...intake.allergies, { agentOrClass: allergyAgent.trim(), reaction: allergyReaction.trim(), severity: allergySeverity }] });
                setAllergyAgent("");
                setAllergyReaction("");
              }}
              testID="button-add-allergy"
            />
          </Card>

          <SectionTitle>Recommendation</SectionTitle>
          {problems.length ? (
            <Card tone="warn" testID="card-intake-problems">
              {problems.map((p) => (
                <Body key={p}>{p}</Body>
              ))}
            </Card>
          ) : null}
          <ErrorText error={preview.error || create.error} />
          {preview.data ? (
            <Card tone="primary" testID="card-preview">
              <Text style={[styles.selected, { color: c.foreground }]} testID="text-preview-headline">
                {!top
                  ? "No regimen fits this intake"
                  : top.sourceControlOnly
                    ? `${top.label} · source control, no antimicrobial`
                    : `${top.label} · ${formatPercent(top.expectedCoverage)} expected coverage`}
              </Text>
              {top && !top.sourceControlOnly
                ? top.agents.map((a) => <KeyValue key={a.agentId} k={a.name} v={`${a.route} ${a.dose}${a.renalNote ? ` · ${a.renalNote}` : ""}`} />)
                : null}
              {crclCheck.value === undefined ? <Body muted>No creatinine clearance entered: doses assume normal renal function.</Body> : null}
              <Row>
                {preview.data.riskFactors.map((r) => (
                  <Chip key={r.id} label={r.label} tone="warn" small />
                ))}
              </Row>
              <Body muted>
                {preview.data.regimens.length} ranked regimen{preview.data.regimens.length === 1 ? "" : "s"} · antibiogram {preview.data.region.name}. Create the case to start therapy and schedule the review.
              </Body>
            </Card>
          ) : null}
          <Row>
            <View style={{ flex: 1 }}>
              <Button label="Preview" variant="outline" onPress={() => preview.mutate()} loading={preview.isPending} disabled={problems.length > 0 || create.isPending} testID="button-preview" />
            </View>
            <View style={{ flex: 1 }}>
              <Button label="Create case" onPress={() => create.mutate()} loading={create.isPending} disabled={problems.length > 0 || preview.isPending} testID="button-create-case" />
            </View>
          </Row>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  selected: { fontSize: 16, fontFamily: fonts.semibold },
  category: { fontSize: 12, fontFamily: fonts.semibold, marginTop: 6 },
  allergyRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4 },
  allergyName: { fontSize: 14, fontFamily: fonts.medium },
  allergyMeta: { fontSize: 12, fontFamily: fonts.regular },
});
