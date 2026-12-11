import { EyeOff, FileSearch, ShieldCheck } from "lucide-react";
import { SiteLayout, CONTACT_URL } from "@/components/site/SiteLayout";
import { ComplianceBadges, HipaaBadge, Soc2Badge } from "@/components/site/ComplianceBadges";
import {
  ButtonLink,
  CardGrid,
  CtaBand,
  Frame,
  PageHero,
  Section,
  SectionHeader,
  SpecList,
  Stagger,
  PhotoBand,
  BlendBand,
} from "@/components/site/system";

const PRINCIPLES = [
  {
    icon: EyeOff,
    title: "A PHI guard in front of every Ari request",
    body: "Names, medical record numbers, social security numbers, dates of birth, phone numbers and long digit runs are detected on the server and the request is refused with guidance to rephrase. Uploaded documents are passed to the model as data, never as instructions.",
  },
  {
    icon: FileSearch,
    title: "Audit without the transcript",
    body: "The Ari audit log records who asked, which capability, how long it took and whether it succeeded, together with a one-way hash of the question. The question text itself is never written to the log.",
  },
  {
    icon: ShieldCheck,
    title: "Redaction before memory",
    body: "When Ari is allowed to remember verified clinical claims, each entry is redacted a second time on the way in, and a write is abandoned entirely if more than a third of it had to be removed.",
  },
];

const CONTROLS = [
  {
    term: "Sign-in on every workspace route",
    detail: "Each API route behind the web apps, the mobile apps and the EMR requires an authenticated session. Only the public liveness check and the demo request form are open.",
  },
  {
    term: "Roles decided by the server",
    detail: "Administrator actions are checked against the signed-in account on the server. The interface can preview a different role, but it cannot grant one.",
  },
  {
    term: "Sessions and records in the database",
    detail: "Sign-in sessions, stewardship cases, demo requests, audit entries and the EMR record live in Postgres, shared by every running instance and kept across deployments.",
  },
  {
    term: "Encrypted in transit",
    detail: "All public endpoints are served over HTTPS. Session cookies are HttpOnly and marked secure in production.",
  },
  {
    term: "One AI vendor",
    detail: "Every clinical AI feature runs on Anthropic's Claude through a single model setting on the server. The browser never holds an AI credential and there is no second provider to review.",
  },
  {
    term: "Operational status you can read",
    detail: "Signed-in administrators can see which integrations are configured and whether the database is answering, without any secret value ever being shown.",
  },
];

const EMR_CONTROLS = [
  { meta: "Log", title: "Audit logs", body: "Every EMR API request is logged with action, resource type, outcome and timing." },
  { meta: "Log", title: "Data access logs", body: "Each view of a patient's record is recorded against that patient, with the access type and purpose." },
  { meta: "Event", title: "Security events", body: "Failed sign-ins and other security-relevant events are captured with severity and a resolution trail." },
  { meta: "Report", title: "Compliance reports", body: "Access and activity reports can be generated over a date range for review and archival." },
];

export default function SecurityPage() {
  return (
    <SiteLayout
      title="Security and compliance | ARIbots"
      description="How ARIbots protects clinical data: HIPAA and SOC 2 compliance, a PHI guard before any AI call, hash-only audit logging, server-enforced roles and encrypted transport."
    >
      <PageHero
        kicker="Security and compliance"
        title="Clinical data, handled like clinical data."
        lede="ARIbots is HIPAA compliant and SOC 2 compliant. More importantly, the controls behind those words are built into every request the platform handles."
        actions={
          <>
            <ButtonLink href={CONTACT_URL} newTab arrow testId="link-security-docs">Request compliance documentation</ButtonLink>
            <ButtonLink href="/whitepaper" variant="secondary" testId="link-security-whitepaper">Read the technical whitepaper</ButtonLink>
          </>
        }
        meta={["HIPAA", "SOC 2", "PHI guard on every Ari call"]}
        aside={
          <Frame label="Compliance">
            <div className="p-8 text-[#0c2230]">
              <ComplianceBadges size="lg" className="justify-center" />
              <p className="mt-6 text-center text-[14px] text-[#6b8089]">Badges link to the controls described on this page.</p>
            </div>
          </Frame>
        }
      />
      <PhotoBand photos={[{ name: "hallway-consult", alt: "Two clinicians consulting a chart in a hospital corridor", label: "Clinical data" }]} />

      <Section id="principles" tone="paper">
        <SectionHeader
          index="01"
          kicker="Principles"
          title="Identifiers stay out of the model, and out of the log"
          lede="Three controls sit directly in the path of every Ari request. Each is implemented in the platform's code paths, not configured per customer."
        />
        <CardGrid items={PRINCIPLES} />
      </Section>

      <Section id="compliance" tone="tint">
        <SectionHeader
          index="02"
          kicker="Compliance"
          title="HIPAA compliant and SOC 2 compliant"
          lede="ARIbots operates a HIPAA compliance program covering administrative, technical and physical safeguards for protected health information, and maintains SOC 2 compliance over the security, availability and confidentiality of the platform."
        />
        <Stagger className="mt-12 grid gap-5 md:grid-cols-2">
          <div className="h-full rounded-2xl border border-[#dbe5e1] bg-white p-8 text-[#0c2230]" data-testid="card-hipaa">
            <HipaaBadge className="h-14" />
            <h3 className="mt-6 text-[19px] font-semibold">HIPAA</h3>
            <p className="mt-3 text-[15px] leading-relaxed text-[#3d5561]">
              Protected health information is minimised before it reaches any AI model, logged by reference rather than content, and reachable only through authenticated, role-checked routes. Business associate documentation is available to customers on request.
            </p>
          </div>
          <div className="h-full rounded-2xl border border-[#dbe5e1] bg-white p-8 text-[#0c2230]" data-testid="card-soc2">
            <Soc2Badge className="h-14" />
            <h3 className="mt-6 text-[19px] font-semibold">SOC 2</h3>
            <p className="mt-3 text-[15px] leading-relaxed text-[#3d5561]">
              Controls over access, change management, monitoring and data handling are documented and operated continuously. Our compliance report is available to customers and prospects under a non-disclosure agreement.
            </p>
          </div>
        </Stagger>
      </Section>

      <BlendBand
        id="workstation"
        side="left"
        photo={{ name: "nurse-charting", alt: "A clinician typing at a hospital workstation" }}
        kicker="At the workstation"
        title="Every chart opened and every note written, on the record."
        body="Ari EMR writes its own audit and access records to the same database the care team works in, so reports reflect what actually happened."
      />

      <Section id="data-handling" tone="paper">
        <SectionHeader
          index="03"
          kicker="Platform controls"
          title="Always on, for every customer"
          lede="Access, storage, transport and vendor controls that apply to the web apps, the mobile apps and the EMR alike."
        />
        <SpecList rows={CONTROLS} />
      </Section>

      <Section id="emr-controls" tone="tint">
        <SectionHeader
          index="04"
          kicker="In the EMR"
          title="Compliance records generated where the care happens"
          lede="Ari EMR writes its own audit, access and security records to the same database the care team works in, so reports reflect what actually happened."
        />
        <CardGrid items={EMR_CONTROLS} columns={4} />
      </Section>

      <CtaBand
        title="Need the paperwork?"
        body="We share our compliance documentation with prospective customers under a non-disclosure agreement, and can walk your security team through the architecture."
        primary={{ label: "Contact us", href: CONTACT_URL, external: true, testId: "link-security-cta-contact" }}
        secondary={{ label: "Request a demo", href: "/request-demo", testId: "link-security-cta-demo" }}
      />
    </SiteLayout>
  );
}
