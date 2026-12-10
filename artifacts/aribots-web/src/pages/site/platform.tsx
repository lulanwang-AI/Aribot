import { Activity, BookOpenCheck, Cpu, Database, FileSearch, FileText, ShieldCheck, Stethoscope, Users } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import {
  ButtonLink,
  CardGrid,
  CtaBand,
  Section,
  SectionHeader,
  SpecList,
  Statement,
  TextLink,
  PageHero,
  PhotoBand,
} from "@/components/site/system";
import { PipelineStrip, WorkspaceDiagram } from "@/components/site/visuals/home";

const GUARANTEES = [
  {
    icon: Cpu,
    title: "One model, one setting",
    body: "Every Ari surface, from the assistant to EMR note drafting, runs on Anthropic's Claude through a single shared model setting. There is no second AI vendor to govern.",
  },
  {
    icon: BookOpenCheck,
    title: "Claims you can trace",
    body: "In Ari mode each clinical fact arrives as a structured claim with its verification source, and each citation is a clickable title, not a bare link in prose.",
  },
  {
    icon: ShieldCheck,
    title: "A PHI guard in front of the model",
    body: "Requests that carry names, record numbers, dates of birth or contact details are stopped before they leave the server, with guidance on how to rephrase.",
  },
  {
    icon: FileSearch,
    title: "Audit by default",
    body: "Ari calls, EMR data access and security events are written to the database as they happen. The Ari audit log stores a hash of each question, never its text.",
  },
  {
    icon: Database,
    title: "State that survives a redeploy",
    body: "Sessions, stewardship cases, demo requests and the EMR record live in Postgres, shared by every running instance of the service.",
  },
  {
    icon: Users,
    title: "Roles the server enforces",
    body: "The interface adapts to physicians, students and administrators, but administrator actions are checked against the signed-in account on the server.",
  },
];

const WORKSPACES = [
  {
    icon: Stethoscope,
    meta: "Answer the question",
    title: "ARIbots AI",
    body: "Evidence synthesis with traceable citations, uploads and voice, and a doctor-only community.",
    href: "/products/aribots",
  },
  {
    icon: Activity,
    meta: "Protect the next decision",
    title: "Ari AMR",
    body: "Antibiograms, case review, formulary guidance and stewardship decisions in one workspace.",
    href: "/products/ari-amr",
  },
  {
    icon: FileText,
    meta: "Carry the story forward",
    title: "Ari EMR",
    body: "Charts, encounters, appointments and care operations in a longitudinal record.",
    href: "/products/ari-emr",
  },
];

export default function PlatformPage() {
  return (
    <SiteLayout
      title="Platform | ARIbots"
      description="How ARIbots connects clinical intelligence, antimicrobial stewardship and the patient record on one Anthropic-powered platform with a PHI guard and audit trail."
    >
      <PageHero
        kicker="The Ari platform"
        title={
          <>
            Three workspaces.
            <br />
            <span className="text-[#0f766e]">One connected care operation.</span>
          </>
        }
        lede="ARIbots AI answers the clinical question, Ari AMR protects the next prescribing decision, and Ari EMR carries the patient's story forward. They share one AI model, one sign-in and one set of safeguards."
        actions={
          <>
            <ButtonLink href="/products/aribots" arrow testId="link-platform-aribots">Explore the workspaces</ButtonLink>
            <ButtonLink href="/whitepaper" variant="secondary" testId="link-platform-whitepaper">Read the whitepaper</ButtonLink>
          </>
        }
        meta={["One model setting", "One sign-in", "One audit trail"]}
        aside={<WorkspaceDiagram />}
      />
      <PhotoBand photos={[{ name: "ward-round", alt: "Clinicians walking a hospital corridor while reviewing a patient chart", label: "One system, every role" }]} />

      <Section id="workspaces" tone="tint">
        <SectionHeader
          index="01"
          kicker="The workspaces"
          title="Each role gets its own surface."
          lede="Start with the workspace your team lives in. The shared thread between them is there when you need it."
        />
        <CardGrid items={WORKSPACES} />
      </Section>

      <Section id="pipeline">
        <SectionHeader
          index="02"
          kicker="One request path"
          title="Every Ari call takes the same route."
          lede="Whether the question comes from the assistant, a stewardship case or an EMR note, it passes the same guard, the same model setting and the same audit."
          action={<TextLink href="/how-it-works" testId="link-platform-how">Step through it</TextLink>}
        />
        <PipelineStrip />
      </Section>

      <Section id="guarantees" tone="tint">
        <SectionHeader
          index="03"
          kicker="What the platform guarantees"
          title="Safeguards that are on for every workspace."
          lede="These are not configuration options. They are how the services are built, and they apply the same way to the web apps, the mobile apps and the EMR."
        />
        <CardGrid items={GUARANTEES} />
      </Section>

      <Section id="statement" tone="deep" photo={{ name: "physician-records", alt: "A physician reviewing patient records on a tablet", blend: "center" }}>
        <Statement attribution="Platform principle">
          The model is one component. The guard, the citations and the audit trail are what make it fit for clinical work.
        </Statement>
      </Section>

      <Section id="stack">
        <SectionHeader index="04" kicker="Under the hood" title="What runs where." />
        <SpecList
          rows={[
            { term: "AI model", detail: "Anthropic's Claude, through one shared model setting for every Ari surface." },
            { term: "Data store", detail: "Postgres for sessions, stewardship cases, demo requests and the EMR record, shared across instances." },
            { term: "Access control", detail: "Sign-in on every workspace route. Administrator actions are checked on the server against the signed-in account." },
            { term: "Audit", detail: "Ari calls, EMR data access and security events are logged as they happen. Questions are stored as hashes only." },
            { term: "Clients", detail: "Web apps for each workspace, plus mobile apps for iOS and Android." },
          ]}
        />
      </Section>

      <CtaBand
        title="Pick the workspace your team lives in"
        body="Start with one product. The shared thread between them is there when you need it."
        primary={{ label: "ARIbots AI", href: "/products/aribots", testId: "link-platform-cta-aribots" }}
        secondary={{ label: "Ari AMR", href: "/products/ari-amr", testId: "link-platform-cta-amr" }}
      />
    </SiteLayout>
  );
}
