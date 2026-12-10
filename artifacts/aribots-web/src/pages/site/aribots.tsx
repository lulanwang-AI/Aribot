import { BookOpenCheck, FileUp, Mic, ShieldCheck, Siren, Users } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import {
  ButtonLink,
  CardGrid,
  Callout,
  CtaBand,
  PageHero,
  Section,
  SectionHeader,
  Split,
  Steps,
  TextLink,
  PhotoBand,
} from "@/components/site/system";
import { AriAnswerMock } from "@/components/site/visuals/home";

const CAPABILITIES = [
  {
    icon: BookOpenCheck,
    title: "Answers with verified citations",
    body: "Each clinical fact arrives as a structured claim with its source. Citations are clickable titles you can open and check.",
  },
  {
    icon: FileUp,
    title: "Uploads treated as data",
    body: "Attach a report or an image and ask about it. Uploaded content is read as data, never as instructions to the model.",
  },
  {
    icon: Mic,
    title: "Voice when your hands are busy",
    body: "Speak the question instead of typing it, on the web or on the mobile app.",
  },
  {
    icon: Siren,
    title: "ER mode",
    body: "Protocol answers framed for time pressure, for the moments when a short, direct answer matters most.",
  },
  {
    icon: Users,
    title: "A doctor-only community",
    body: "Verified peers for the cases that need another set of eyes, with triage threads kept free of identifiers.",
  },
  {
    icon: ShieldCheck,
    title: "Safety gates that do not change",
    body: "The PHI guard and audit trail apply to every role. Depth and terminology adapt to the licence on the account.",
  },
];

const AUDIENCES = [
  {
    title: "Attending and consulting physicians",
    body: "Evidence synthesis with traceable citations, differential reasoning, calculators and protocol lookups, plus a community of verified peers for the cases that need another set of eyes.",
  },
  {
    title: "Residents and advanced practice clinicians",
    body: "The same Ari capabilities with depth tuned to the signed-in licence, an ER mode for protocol answers under time pressure, and triage discussion threads kept free of identifiers.",
  },
  {
    title: "Pharmacists and nurses",
    body: "Pharmacokinetic detail and renal and hepatic adjustments for pharmacists, workflow-centred framing for nurses, and a shared record of what the team asked and decided.",
  },
];

export default function AribotsProductPage() {
  return (
    <SiteLayout
      title="ARIbots AI | Clinical intelligence for physicians"
      description="ARIbots AI is the clinical intelligence workspace: Ari answers with verified citations, clinical tools, voice, uploads and a doctor-only community."
    >
      <PageHero
        kicker="ARIbots AI"
        title={
          <>
            Think with the evidence,
            <br />
            <span className="text-[#0f766e]">not around it.</span>
          </>
        }
        lede="Ari is a clinical assistant built by Dr. Chet Chea for licensed clinicians. Ask in plain language, attach a report or an image, speak instead of typing, and get an answer whose every claim shows where it came from."
        actions={
          <>
            <ButtonLink href="/sign-in" arrow testId="link-aribots-signin">Open ARIbots</ButtonLink>
            <ButtonLink href="/request-demo" variant="secondary" testId="link-aribots-demo">Request a demo</ButtonLink>
          </>
        }
        meta={["For licensed clinicians", "Web, iOS and Android"]}
        aside={
          <div>
            <AriAnswerMock />
            <p className="mt-3 text-center font-mono text-[11px] uppercase tracking-[0.12em] text-[#6b8089]">Illustrative example</p>
          </div>
        }
      />
      <PhotoBand photos={[{ name: "physician-tablet", alt: "A physician reading clinical results on a tablet", label: "Physicians" }]} />

      <Section id="capabilities" tone="tint">
        <SectionHeader
          index="01"
          kicker="What Ari does"
          title="A clinical assistant you can audit."
          lede="Ari covers the everyday work of clinical reasoning: questions, documents, protocols and peers. Every answer is built to be checked."
        />
        <CardGrid items={CAPABILITIES} />
      </Section>

      <Section id="workflow">
        <Split
          index="02"
          kicker="In practice"
          title="From question to cited answer."
          body="The workflow is the same whether you type, speak or attach a file."
          visual={
            <Steps
              steps={[
                { title: "Ask", body: "Plain language, a report, an image, or your voice." },
                { title: "Screen", body: "The PHI guard stops identifiers on the server before anything reaches the model." },
                { title: "Answer", body: "Structured claims, each with a clickable citation." },
                { title: "Discuss", body: "Take hard cases to verified peers in the community, without identifiers." },
              ]}
            />
          }
          action={<TextLink href="/how-it-works" testId="link-aribots-how">How Ari works in detail</TextLink>}
        />
      </Section>

      <Section id="audience" tone="tint">
        <SectionHeader
          index="03"
          kicker="Who it is for"
          title="Built for the people who sign the order."
          lede="Ari tailors depth and terminology to the licence on the account. The safety gates do not change with the role."
        />
        <CardGrid items={AUDIENCES} />
      </Section>

      <Section id="scope" width="narrow">
        <SectionHeader index="04" kicker="Scope" title="Decision support, not a decision maker." />
        <div className="mt-10">
          <Callout title="Clinical judgement stays with the clinician" tone="limit">
            Ari supports licensed professionals. It does not diagnose or prescribe on its own, and its answers should be checked against
            the cited sources and the patient in front of you. <TextLink href="/science">Read our methods and limits</TextLink>
          </Callout>
        </div>
      </Section>

      <CtaBand
        title="Ask Ari your next question"
        body="Sign in with your clinician account, or walk through the workspace with our team first."
        primary={{ label: "Sign in to ARIbots", href: "/sign-in", testId: "link-aribots-cta-signin" }}
        secondary={{ label: "Request a demo", href: "/request-demo", testId: "link-aribots-cta-demo" }}
      />
    </SiteLayout>
  );
}
