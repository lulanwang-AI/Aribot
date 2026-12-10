import { Activity, FileText, Pill, ShieldCheck } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import {
  ButtonLink,
  Callout,
  CardGrid,
  CtaBand,
  Frame,
  PageHero,
  Section,
  SectionHeader,
  SpecList,
  Steps,
  Stagger,
  type StepItem,
  PhotoBand,
} from "@/components/site/system";
import { AnswerAnatomy, PipelineVisual } from "@/components/site/visuals/how-it-works";

const PIPELINE: StepItem[] = [
  {
    meta: "Input",
    title: "A clinician asks a question",
    body: "The question is asked inside a workspace and a capability, such as antibiotic stewardship, pharmacy, calculators or clinical protocols. Each capability tells Ari what details it needs, for example the treating facility for stewardship questions. PDFs and images can be attached where the capability accepts them.",
  },
  {
    meta: "Before anything leaves the server",
    title: "The PHI guard screens the request",
    body: "Pattern checks look for names tied to a patient, record numbers, social security numbers, full dates of birth, phone numbers, email addresses and street addresses. A match stops the request with a 422 and guidance on rephrasing with clinical descriptors. False positives are accepted on purpose; a blocked question is cheaper than a leaked one.",
  },
  {
    meta: "Context",
    title: "The workspace supplies the frame",
    body: "The request carries the mode, the capability and the question. The system prompt adds the signed-in clinician's licence type, so depth and framing fit a physician, a pharmacist, a nurse or a student. Ari answers one question per call; it is not handed a patient's chart.",
  },
  {
    meta: "Evidence",
    title: "Ari retrieves sources through connected tools",
    body: "In Ari mode the model can query connected literature and reference sources: PubMed, bioRxiv and medRxiv, ClinicalTrials.gov, ChEMBL, Open Targets, CMS coverage and the NPI registry. ER mode skips tool calls so protocol answers come back fast.",
  },
  {
    meta: "Reasoning",
    title: "Claims are written as structured blocks",
    body: "Ari interleaves prose with four kinds of structured block: a section marker naming the capability, claims that record whether they were verified and against what, citations with a DOI or URL and an evidence class, and numbered reasoning steps that report whether each step completed.",
  },
  {
    meta: "Output",
    title: "The answer renders with its sources",
    body: "The apps parse those blocks into readable claims, numbered sources and step lists, so a reader sees what Ari asserts and where it came from instead of an unbroken paragraph. The answer streams as it is written.",
  },
  {
    meta: "Record",
    title: "The call is written to the audit log",
    body: "Each call records the user, licence type, mode, capability, attachment count, latency, outcome and a SHA-256 hash of the question. The question text and the answer text are never stored in the audit log.",
  },
];

const BLOCKS = [
  { term: "ari_section", detail: "Names the capability and mode (Ari or ER) the answer was produced under." },
  { term: "ari_claim", detail: "One clinical assertion, with a verified flag and the source it was checked against." },
  { term: "ari_citation", detail: "A source with its title, a DOI or URL, and an evidence class." },
  { term: "ari_step", detail: "A numbered reasoning step with a status: complete, partial or no result, and any partial findings." },
];

const WORKSPACES = [
  {
    icon: Activity,
    meta: "Clinical intelligence",
    title: "ARIbots AI",
    body: "Nine Ari capabilities, an ER mode, and a community of verified clinicians for the cases that need another set of eyes.",
    href: "/products/aribots",
  },
  {
    icon: Pill,
    meta: "Antimicrobial stewardship",
    title: "Ari AMR",
    body: "Cases, antibiograms, the formulary and guidance, with a deterministic engine for empiric and targeted therapy and Ari alongside for the questions around it.",
    href: "/products/ari-amr",
  },
  {
    icon: FileText,
    meta: "The patient record",
    title: "Ari EMR",
    body: "Ari drafts SOAP notes from the encounter, structures dictation and suggests codes from an allowed library. The clinician reviews and signs.",
    href: "/products/ari-emr",
  },
  {
    icon: ShieldCheck,
    meta: "Everywhere",
    title: "Same safeguards on mobile",
    body: "The iOS, Android and web apps call the same server, so the PHI guard and the audit log apply the same way on a phone.",
    href: "/mobile",
  },
];

export default function HowItWorksPage() {
  return (
    <SiteLayout
      title="How Ari works | ARIbots"
      description="The path of a clinical question through Ari: PHI screening, evidence retrieval, structured claims with citations, and an audit log that stores a hash, never the text."
    >
      <PageHero
        kicker="How Ari works"
        title="From a clinical question to a cited answer"
        lede="Every Ari answer follows the same path. Identifiers are screened out first, evidence is pulled from named sources, each claim is tied to where it came from, and the call is recorded without keeping what was asked."
        actions={
          <>
            <ButtonLink href="/request-demo" arrow testId="link-hiw-demo">
              See it on your questions
            </ButtonLink>
            <ButtonLink href="/science" variant="secondary" testId="link-hiw-science">
              Our evidence standards
            </ButtonLink>
          </>
        }
        meta={["7 stages", "PHI screened server-side", "Question stored as a hash"]}
        aside={<PipelineVisual />}
      />
      <PhotoBand photos={[{ name: "physician-tablet", alt: "A physician reading clinical results on a tablet", label: "The question" }]} />

      <Section id="pipeline" tone="paper">
        <SectionHeader
          index="01"
          kicker="The pipeline"
          title="Seven stages, in the order they run"
          lede="This is the request path in the Ari service as it is built today. Nothing here is optional per customer; it runs the same way for every workspace and every app."
        />
        <div className="grid gap-12 lg:grid-cols-[1.4fr_1fr]">
          <Steps steps={PIPELINE} />
          <div className="lg:pt-12">
            <div className="lg:sticky lg:top-28">
              <Callout title="Why the guard comes first">
                The PHI check runs on the server before the request reaches the model provider and before anything is written to Ari's memory store. A question that trips it is never sent.
              </Callout>
            </div>
          </div>
        </div>
      </Section>

      <Section id="anatomy" tone="tint">
        <SectionHeader
          index="02"
          kicker="Anatomy of an answer"
          title="Every assertion carries its source"
          lede="Below is an illustrative example of how a structured answer is laid out. The question and its content are invented for this page; the shape is the one Ari produces."
        />
        <div className="mt-12 grid gap-10 lg:grid-cols-[1.25fr_1fr] lg:items-start">
          <Frame label="Illustrative example">
            <AnswerAnatomy />
          </Frame>
          <div>
            <h3 className="font-display text-[1.5rem] font-medium leading-snug text-[#0c2230]">The four structured blocks</h3>
            <p className="mt-3 text-[15px] leading-relaxed text-[#3d5561]">
              The model writes these as JSON lines between its prose. The apps parse them, so a claim and its source stay attached all the way to the screen, and the voice reader strips them so they are never read aloud.
            </p>
            <SpecList rows={BLOCKS.map((b) => ({ term: b.term, detail: b.detail }))} />
          </div>
        </div>
      </Section>

      <Section id="limits" tone="paper">
        <SectionHeader
          index="03"
          kicker="What Ari will not do"
          title="Decision support, not a decision"
          lede="Ari is built for licensed professionals and students under supervision. These limits are part of the design, not fine print."
        />
        <Stagger className="mt-12 grid gap-5 md:grid-cols-3">
          <Callout tone="limit" title="It does not diagnose">
            Ari synthesises evidence and lays out reasoning. It does not examine a patient, and its output is not a diagnosis or an order.
          </Callout>
          <Callout tone="limit" title="The clinician stays responsible">
            Every answer is reviewed by the person who asked. In the EMR, Ari marks where clinician input is still needed, and nothing is signed for you.
          </Callout>
          <Callout tone="limit" title="Identifiers are not sent">
            Questions that contain names, record numbers, dates of birth or contact details are blocked. Ask with clinical descriptors such as age, sex and presentation.
          </Callout>
        </Stagger>
      </Section>

      <Section id="where" tone="tint">
        <SectionHeader
          index="04"
          kicker="Where it runs"
          title="One pipeline behind every workspace"
          lede="The same service answers in the clinical assistant, the stewardship workspace, the record and the mobile apps."
        />
        <CardGrid items={WORKSPACES} columns={4} />
      </Section>

      <CtaBand
        title="Bring your hardest questions"
        body="A walkthrough with a clinician on our team, using the questions your service asks every day, so you can judge the answers and their sources yourself."
        primary={{ label: "Request a demo", href: "/request-demo", testId: "link-hiw-cta-demo" }}
        secondary={{ label: "Read the whitepaper", href: "/whitepaper", testId: "link-hiw-cta-whitepaper" }}
      />
    </SiteLayout>
  );
}
