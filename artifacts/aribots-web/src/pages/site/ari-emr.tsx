import {
  CalendarDays,
  ClipboardList,
  FileText,
  Inbox,
  Receipt,
  ScanLine,
  ShieldCheck,
  Stethoscope,
  Users,
} from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import {
  ButtonLink,
  CardGrid,
  CtaBand,
  PageHero,
  Section,
  SectionHeader,
  SpecList,
  Split,
  Steps,
  PhotoBand,
  BlendBand,
} from "@/components/site/system";
import { EncounterTimeline, SoapNoteVisual } from "@/components/site/visuals/emr";

const FEATURES = [
  {
    icon: Stethoscope,
    title: "Patient charts",
    body: "Problems, medications, allergies, vitals and orders on one longitudinal record, with status and severity visible at a glance.",
  },
  {
    icon: CalendarDays,
    title: "Scheduling",
    body: "Appointments by provider, department and visit type, from check-in through completion, with no-shows and cancellations tracked.",
  },
  {
    icon: FileText,
    title: "Encounters and notes with Ari",
    body: "Draft a SOAP note from the encounter and chart, turn a dictated narrative into structured sections, and summarise, expand or restructure text without inventing facts.",
  },
  {
    icon: ScanLine,
    title: "Imaging and DICOM",
    body: "Upload and parse DICOM studies, browse sample studies, and render volumes in three dimensions alongside the chart they belong to.",
  },
  {
    icon: ClipboardList,
    title: "Orders and results",
    body: "Labs, imaging, procedures and referrals with priority, status and resulted summaries that flow straight into the note.",
  },
  {
    icon: Receipt,
    title: "Billing, claims and payments",
    body: "Charges with suggested CPT and ICD-10 codes drawn from the documentation, claims by status, payer coverage and a collections summary.",
  },
  {
    icon: Users,
    title: "Patient relationship management",
    body: "Engagement status, communications history, outreach campaigns, care tasks and referrals, so follow-up is a workflow rather than a memory.",
  },
  {
    icon: Inbox,
    title: "In-basket",
    body: "Results, messages and tasks in one queue with unread counts, routed to the clinician who needs to act.",
  },
  {
    icon: ShieldCheck,
    title: "Audit and compliance",
    body: "Every request is written to the audit log, every chart view to the data access log, with security events and compliance reports for the compliance officer.",
  },
];

const STEPS = [
  { meta: "Front desk", title: "Check in", body: "The visit appears on the schedule with the reason, provider and location. Status moves from scheduled to checked in." },
  { meta: "Before the room", title: "Review the chart", body: "Active problems, current medications, allergies, the latest vitals and recent results on one screen, and Ari can answer questions about them." },
  { meta: "In the encounter", title: "Document with Ari", body: "Dictate or type, let Ari structure the SOAP note from the chart context, then edit and sign. Ari marks where clinician input is still needed." },
  { meta: "After the visit", title: "Code, bill, follow up", body: "Ari suggests codes from an allowed library and the documentation. Charges and claims are filed, and follow-up lands in the in-basket and the CRM." },
];

const AUDIENCES = [
  {
    term: "Clinicians",
    detail: "A chart that is fast to read and a note that is fast to finish, with Ari doing the restructuring and never the diagnosing.",
  },
  {
    term: "Practice and revenue managers",
    detail: "Scheduling, charges, claims, payer coverage and collections in one place, with code suggestions grounded in what was actually documented.",
  },
  {
    term: "Compliance officers",
    detail: "Audit logs, per-patient data access logs, security events and compliance reports generated from the same database the care team works in.",
  },
];

export default function AriEmrProductPage() {
  return (
    <SiteLayout
      title="Ari EMR | The record that carries the story forward"
      description="Ari EMR is the operational record: patient charts, scheduling, encounters and Ari-assisted notes, DICOM imaging, billing, CRM, in-basket and audit logging."
    >
      <PageHero
        kicker="Ari EMR · The patient record"
        title="Carry the story forward."
        lede="The operational record for charts, imaging, appointments, care operations, reporting and billing, so what the team learns in one encounter is still there in the next."
        actions={
          <>
            <ButtonLink href="/ari-emr/" external arrow testId="link-emr-open">Open Ari EMR</ButtonLink>
            <ButtonLink href="/request-demo" variant="secondary" testId="link-emr-demo">Request a demo</ButtonLink>
          </>
        }
        meta={["One application", "One database", "Every chart view logged"]}
        aside={<EncounterTimeline />}
      />
      <PhotoBand photos={[{ name: "physician-records", alt: "A physician reviewing patient records on a tablet at a ward desk", label: "The record" }]} />

      <Section id="features" tone="tint">
        <SectionHeader
          index="01"
          kicker="What is in the record"
          title="Everything an encounter needs, and what comes after it"
          lede="Built as one application on one database, so the chart, the schedule, the bill and the audit trail always agree."
        />
        <CardGrid items={FEATURES} />
      </Section>

      <Section id="notes">
        <Split
          index="02"
          kicker="Documentation"
          title="Ari restructures. The clinician decides."
          body="Ari drafts the note from the chart and what was said in the room, and leaves a visible gap wherever judgement is required. Nothing is signed until a clinician has read it."
          points={[
            "SOAP structure from dictation or free text",
            "Assessment left for the clinician when the chart does not support one",
            "Summarise, expand or restructure without adding facts",
          ]}
          visual={<SoapNoteVisual />}
        />
      </Section>

      <Section id="workflow" tone="tint">
        <SectionHeader
          index="03"
          kicker="An encounter in Ari EMR"
          title="From check-in to follow-up"
          lede="Ari assists at the documentation and coding steps. The clinician reviews and signs, and the system records who did what."
        />
        <Steps steps={STEPS} />
      </Section>

      <BlendBand
        id="desk"
        side="left"
        photo={{ name: "physician-desk", alt: "A physician working at a computer in a clinic office" }}
        kicker="At the desk"
        title="The next clinician starts from what the last one saw."
        body="Encounters and notes live in one record, so the hand-off is the chart itself rather than a summary of it."
      />

      <Section id="audience">
        <SectionHeader index="04" kicker="Who it is for" title="One record, three jobs" />
        <SpecList rows={AUDIENCES} />
      </Section>

      <CtaBand
        title="Open the EMR"
        body="Sign in with your clinician account or the shared demo account, or book a walkthrough with our team."
        primary={{ label: "Open Ari EMR", href: "/ari-emr/", external: true, testId: "link-emr-cta-open" }}
        secondary={{ label: "Request a demo", href: "/request-demo", testId: "link-emr-cta-demo" }}
      />
    </SiteLayout>
  );
}
