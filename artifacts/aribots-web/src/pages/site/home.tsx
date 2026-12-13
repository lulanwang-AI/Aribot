import { Activity, FileSearch, FileText, Lock, ShieldCheck, Stethoscope } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { ComplianceBadges } from "@/components/site/ComplianceBadges";
import {
  ButtonLink,
  CardGrid,
  CtaBand,
  PageHero,
  Reveal,
  Section,
  SectionHeader,
  Split,
  StatRow,
  Steps,
  TextLink,
  PhotoBand,
  BlendBand,
} from "@/components/site/system";
import { AriAnswerMock, WorkspaceDiagram } from "@/components/site/visuals/home";
import { IntegrationStrip } from "@/components/connectors/integration-strip";

const TRUST_POINTS = [
  {
    icon: ShieldCheck,
    title: "Identifiers never reach the model",
    body: "A PHI guard screens every Ari request for names, record numbers, dates of birth and contact details before anything is sent, and treats uploads as data rather than instructions.",
  },
  {
    icon: FileSearch,
    title: "An audit trail without the transcript",
    body: "Every Ari call is logged with a hash of the question, the capability, latency and outcome. The text of the question is never stored in the audit log.",
  },
  {
    icon: Lock,
    title: "Access decided on the server",
    body: "Every workspace route sits behind sign-in, administrator actions are checked server-side, and sessions live in the database rather than in one server's memory.",
  },
];

const PRODUCTS = [
  {
    icon: Stethoscope,
    meta: "Think with the evidence",
    title: "ARIbots AI",
    body: "Clinical intelligence for licensed clinicians: questions answered with traceable citations, uploads and voice, and a community of verified peers.",
    href: "/products/aribots",
  },
  {
    icon: Activity,
    meta: "Protect the next decision",
    title: "Ari AMR",
    body: "A stewardship workspace for antibiograms, case review, formulary guidance and responsible therapy decisions.",
    href: "/products/ari-amr",
  },
  {
    icon: FileText,
    meta: "Carry the story forward",
    title: "Ari EMR",
    body: "The longitudinal record for charts, encounters, appointments and care operations, so context outlasts a single visit.",
    href: "/products/ari-emr",
  },
];

const ANSWER_STEPS = [
  { title: "You ask in plain language", body: "Type, speak, or attach a report. Ari tailors depth to the licence on your account." },
  { title: "The PHI guard checks the request", body: "Requests carrying identifiers are stopped on the server before they reach the model, with guidance on how to rephrase." },
  { title: "Ari answers in structured claims", body: "Each clinical fact arrives as a claim with its verification source, and each citation is a clickable title." },
  { title: "The call is audited", body: "Capability, latency and outcome are logged with a hash of the question. The question text is never stored." },
];

export default function HomePage() {
  return (
    <SiteLayout
      title="ARIbots | One clinical system. Three ways in."
      description="ARIbots connects clinical intelligence, antimicrobial stewardship and the longitudinal patient record for physicians, pharmacists and care teams."
    >
      <HomeHero />
      <PhotoBand photos={[{ name: "care-team", alt: "Three clinicians discussing a case around a tablet", label: "Care teams" }]} />

      <Section id="products" tone="tint">
        <SectionHeader
          index="01"
          kicker="The platform"
          title="Three workspaces. One connected care operation."
          lede="Start where your work lives today. Ari keeps intelligence, stewardship and the medical record in conversation, without forcing every role into the same interface."
          action={<TextLink href="/platform" testId="link-home-platform">Platform overview</TextLink>}
        />
        <CardGrid items={PRODUCTS} />
      </Section>

      <Section id="how">
        <Split
          index="02"
          kicker="How Ari answers"
          title="Every claim shows where it came from."
          body="Ari is built for clinicians who need to check the reasoning, not just read the conclusion. The path from question to answer is the same in every workspace."
          visual={<Steps steps={ANSWER_STEPS} />}
          action={<TextLink href="/how-it-works" testId="link-home-how-it-works">See the full pipeline</TextLink>}
        />
      </Section>

      <Section id="stewardship" tone="deep" photo={{ name: "scientist-screen", alt: "A scientist analysing laboratory data on a computer screen" }}>
        <SectionHeader
          index="03"
          kicker="Why stewardship"
          tone="dark"
          title="Antimicrobial resistance is a prescribing problem as much as a microbiology one."
          lede="The burden is measured in deaths, and a meaningful share of antibiotic use is avoidable. Stewardship works best when the evidence is in front of the prescriber at the moment of decision."
          action={<TextLink href="/stewardship" tone="dark" testId="link-home-stewardship">The case in numbers</TextLink>}
        />
        <StatRow
          tone="dark"
          stats={[
            { value: 1.27, decimals: 2, suffix: "M", label: "deaths worldwide directly attributable to bacterial antimicrobial resistance in 2019.", cite: 1 },
            { value: 30, suffix: "%", label: "of US outpatient antibiotic prescriptions estimated to be inappropriate: 506 written per 1,000 people a year, 353 likely appropriate.", cite: 2 },
          ]}
        />
        <div className="mt-10 grid gap-2 text-[13px] leading-relaxed text-white/50">
          <p id="ref-1">
            [1] Antimicrobial Resistance Collaborators. Global burden of bacterial antimicrobial resistance in 2019. Lancet 2022;399:629-655.{" "}
            <a className="text-[#7dd3c8] hover:underline" href="https://doi.org/10.1016/S0140-6736(21)02724-0" target="_blank" rel="noopener noreferrer">doi:10.1016/S0140-6736(21)02724-0</a>
          </p>
          <p id="ref-2">
            [2] Fleming-Dutra KE, et al. Prevalence of inappropriate antibiotic prescriptions among US ambulatory care visits, 2010-2011. JAMA 2016;315:1864-1873.{" "}
            <a className="text-[#7dd3c8] hover:underline" href="https://doi.org/10.1001/jama.2016.4151" target="_blank" rel="noopener noreferrer">doi:10.1001/jama.2016.4151</a>
          </p>
        </div>
      </Section>

      <Section id="evidence" tone="tint">
        <Split
          reverse
          index="04"
          kicker="Evidence and rigor"
          title="Built to be checked, not trusted blindly."
          body="We publish how Ari is built, how we evaluate it and where it should not be used. Clinical decision support earns its place by being transparent about its limits."
          points={[
            "Structured claims and citations instead of free prose.",
            "One governed model setting across every surface.",
            "Clinician judgement stays in the loop for every decision.",
          ]}
          visual={<WorkspaceDiagram />}
          action={<TextLink href="/science" testId="link-home-science">Read our methods and limits</TextLink>}
        />
      </Section>

      <BlendBand
        photo={{ name: "physician-records", alt: "A physician reviewing patient records on a tablet at a ward desk" }}
        kicker="At the point of care"
        title="Evidence, stewardship and the record, connected."
        body="Intelligence, stewardship and the medical record stay in conversation, and every claim Ari makes arrives with its source."
        action={<TextLink href="/how-it-works" testId="link-home-blend-how">See how Ari answers</TextLink>}
      />

      <IntegrationStrip />

      <Section id="trust">
        <SectionHeader
          index="05"
          kicker="Built for clinical data"
          title="HIPAA compliant. SOC 2 compliant."
          lede="Compliance is a property of how the system is built, not a badge on a page. These are three of the controls that are on by default."
          action={<TextLink href="/security" testId="link-trust-security">How we protect clinical data</TextLink>}
        />
        <Reveal className="mt-8 text-[#0c2230]">
          <ComplianceBadges size="md" />
        </Reveal>
        <CardGrid items={TRUST_POINTS} />
      </Section>

      <CtaBand
        title="See Ari on your own workflows"
        body="A short walkthrough with a clinician on our team, using the questions, antibiograms and chart work your service handles every day."
        primary={{ label: "Request a demo", href: "/request-demo", testId: "link-home-request-demo" }}
        secondary={{ label: "Read the whitepaper", href: "/whitepaper", testId: "link-home-whitepaper" }}
      />
    </SiteLayout>
  );
}

function HomeHero() {
  return (
    <PageHero
      kicker="Clinical context, connected"
      title={
        <>
          One clinical system.
          <br />
          <span className="text-[#0f766e]">Three ways in.</span>
        </>
      }
      lede="Ari connects clinical intelligence, antimicrobial stewardship and the longitudinal patient record. Each team gets the right workspace, with a shared thread from question to action to continuity."
      actions={
        <>
          <ButtonLink href="/platform" arrow testId="button-hero-cta">Explore the platform</ButtonLink>
          <ButtonLink href="/how-it-works" variant="secondary" testId="button-hero-learn">How Ari works</ButtonLink>
        </>
      }
      meta={["3 connected workspaces", "Web, iOS and Android", "HIPAA and SOC 2"]}
      aside={
        <div>
          <AriAnswerMock />
          <p className="mt-3 text-center font-mono text-[11px] uppercase tracking-[0.12em] text-[#6b8089]">Illustrative example</p>
        </div>
      }
    />
  );
}
