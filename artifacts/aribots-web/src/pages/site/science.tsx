import { BookOpenCheck, Brain, Gauge, Lock, UserCheck } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import {
  ButtonLink,
  Callout,
  CardGrid,
  Cite,
  CtaBand,
  Frame,
  Kicker,
  PageHero,
  References,
  Section,
  SectionHeader,
  SpecList,
  Statement,
  Steps,
  type Reference,
  PhotoBand,
} from "@/components/site/system";

const REFS: Reference[] = [
  {
    n: 1,
    text: (
      <>
        Singhal K, Azizi S, Tu T, et al. Large language models encode clinical knowledge. <em>Nature</em>. 2023;620(7972):172-180.
      </>
    ),
    href: "https://doi.org/10.1038/s41586-023-06291-2",
    id: "doi:10.1038/s41586-023-06291-2",
  },
  {
    n: 2,
    text: (
      <>
        Barlam TF, Cosgrove SE, Abbo LM, et al. Implementing an antibiotic stewardship program: guidelines by the Infectious Diseases Society of America and the Society for Healthcare Epidemiology of America. <em>Clin Infect Dis</em>. 2016;62(10):e51-e77.
      </>
    ),
    href: "https://doi.org/10.1093/cid/ciw118",
    id: "doi:10.1093/cid/ciw118",
  },
];

const PRINCIPLES = [
  {
    icon: BookOpenCheck,
    title: "Every claim tied to a source",
    body: "Ari marks the claims in an answer and attaches the citation that supports each one, so a reader can check the statement against the paper or guideline it came from.",
  },
  {
    icon: Brain,
    title: "Evidence kept apart from reasoning",
    body: "What the literature says and how Ari applies it to the question are shown as separate steps. A reader can accept the evidence and still disagree with the inference.",
  },
  {
    icon: Gauge,
    title: "Thin evidence said out loud",
    body: "When the evidence is limited, conflicting or extrapolated from another population, the answer says so rather than writing with the same confidence throughout.",
  },
  {
    icon: UserCheck,
    title: "The clinician decides",
    body: "Ari supports a decision made by a licensed professional who knows the patient. It does not order, prescribe or act on its own.",
  },
  {
    icon: Lock,
    title: "Identifiers never sent",
    body: "A PHI guard screens each request for names, record numbers, dates of birth and contact details before anything reaches the model.",
  },
];

function AnswerAnatomy() {
  const rows = [
    { tag: "claim", text: "First-line empiric therapy for this syndrome is ...", tone: "text-[#0c2230]" },
    { tag: "citation", text: "Society guideline, year, section", tone: "text-[#0f766e]" },
    { tag: "step", text: "Applied to this patient because renal function ...", tone: "text-[#3d5561]" },
    { tag: "limit", text: "Evidence in this subgroup is limited to observational data.", tone: "text-[#b45309]" },
  ];
  return (
    <Frame label="Anatomy of an Ari answer">
      <ul className="divide-y divide-[#dbe5e1]">
        {rows.map((r) => (
          <li key={r.tag} className="grid grid-cols-[6.5rem_1fr] items-baseline gap-3 px-5 py-4">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#6b8089]">{r.tag}</span>
            <span className={`text-[14px] leading-relaxed ${r.tone}`}>{r.text}</span>
          </li>
        ))}
      </ul>
      <p className="border-t border-[#dbe5e1] bg-[#fafbf9] px-5 py-3 text-[12px] text-[#6b8089]">Illustrative structure only, not a clinical recommendation.</p>
    </Frame>
  );
}

export default function SciencePage() {
  return (
    <SiteLayout
      title="Science & evidence | ARIbots"
      description="How ARIbots grounds Ari's answers in cited evidence, how we evaluate changes with clinician review, the sources Ari draws on, and the limits you should know about."
    >
      <PageHero
        kicker="Science & evidence"
        title={<>Evidence first. Uncertainty stated.</>}
        lede="A clinical answer is only useful if you can see where it came from and how sure it is. These are the methods behind Ari, and the limits we hold ourselves to."
        actions={
          <>
            <ButtonLink href="/how-it-works" arrow testId="link-science-how">
              How Ari works
            </ButtonLink>
            <ButtonLink href="/whitepaper" variant="secondary" testId="link-science-whitepaper">
              Read the whitepaper
            </ButtonLink>
          </>
        }
        aside={<AnswerAnatomy />}
        meta={["Methods, not marketing claims", "Limitations listed", "Sources: Nature, CID"]}
      />
      <PhotoBand photos={[{ name: "lab-microscope", alt: "A scientist examining a sample under a microscope beside a data screen", label: "Laboratory" }, { name: "lab-scientists", alt: "Two scientists in a laboratory reviewing results on a tablet", label: "Evidence" }, { name: "scientist-screen", alt: "A scientist analysing laboratory data on a computer screen", label: "Evaluation" }]} />

      <Section id="principles" tone="tint">
        <SectionHeader
          index="01"
          kicker="Our principles"
          title="Five rules every answer is built to follow."
          lede="They shape how Ari is prompted, how answers are structured on screen, and what we check before a change ships."
        />
        <CardGrid items={PRINCIPLES} />
      </Section>

      <Section id="evaluation">
        <SectionHeader
          index="02"
          kicker="How we evaluate"
          title="Clinicians review the answers, not just a benchmark score."
          lede="This is our evaluation method and the commitments that go with it. We will publish results when they have been through independent review, and we do not quote figures before then."
        />
        <Steps
          steps={[
            {
              meta: "Question sets",
              title: "Clinician-written questions for each specialty",
              body: "Physicians and pharmacists write the questions they actually face, including the ambiguous and the uncommon, rather than relying on exam-style multiple choice.",
            },
            {
              meta: "Blinded review",
              title: "Answers graded without knowing their source",
              body: "Reviewers score each answer for accuracy, whether the citations support the claims they are attached to, potential for harm, and completeness.",
            },
            {
              meta: "Regression checks",
              title: "Re-run before any model or prompt change",
              body: "A change to the model, the prompts or the parsing of answers does not ship until the question sets have been re-run and compared with the previous version.",
            },
            {
              meta: "Monitoring",
              title: "The audit log watched for failures",
              body: "Each Ari call is logged with a hash of the question, the capability used, latency and outcome. Errors, refusals and timeouts are reviewed so failures are found by us, not by a patient.",
            },
          ]}
        />
      </Section>

      <Section id="why" tone="deep" photo={{ name: "physician-tablet", alt: "A physician reading clinical results on a tablet", blend: "center" }}>
        <div className="mb-8 flex justify-center">
          <Kicker index="03" tone="dark">Why this matters</Kicker>
        </div>
        <Statement attribution="Singhal et al., Nature 2023">
          A model that scores well on medical exam questions can still fall short of clinicians when physicians review its answers in detail.
        </Statement>
        <p className="mx-auto mt-8 max-w-2xl text-center text-[16px] leading-relaxed text-white/65">
          In a study introducing the MultiMedQA benchmark, Flan-PaLM reached state-of-the-art multiple-choice accuracy, yet human evaluation revealed key gaps, and the tuned Med-PaLM model remained inferior to clinicians
          <Cite n={1} tone="dark" />. That is why our evaluation centres on clinician review rather than on benchmark scores alone.
        </p>
      </Section>

      <Section id="limitations">
        <SectionHeader
          index="04"
          kicker="Known limitations"
          title="What Ari can get wrong, and what it is not for."
          lede="Every clinical tool has limits. We would rather you read them here than discover them on a ward."
        />
        <div className="mt-12 grid gap-5 md:grid-cols-2">
          <Callout tone="limit" title="Models make errors">
            Language models can produce statements that sound right and are wrong, or attach a citation that does not fully support a claim. Check the source before acting on anything that matters.
          </Callout>
          <Callout tone="limit" title="Guidance goes out of date">
            Guidelines and evidence change. An answer can reflect an older recommendation, so dates on cited sources should be read as carefully as their content.
          </Callout>
          <Callout tone="limit" title="Local resistance differs">
            Susceptibility varies by region, facility and unit. Recommendations are only as good as the antibiogram behind them, and regional defaults are labelled as defaults.
          </Callout>
          <Callout tone="limit" title="Not a validated medical device">
            Ari is decision support for licensed professionals. It has not been cleared or validated as a medical device and does not replace clinical judgement.
          </Callout>
          <Callout tone="limit" title="Not for emergencies">
            Do not use Ari where minutes matter. Follow your institution's emergency protocols and escalate to the responsible clinician.
          </Callout>
          <Callout title="Identifiable data stays out">
            The PHI guard is a safeguard, not a licence. Leave names, record numbers and other identifiers out of questions in the first place.
          </Callout>
        </div>
      </Section>

      <Section id="sources" tone="tint">
        <SectionHeader
          index="05"
          kicker="Sources Ari draws on"
          title="Where the evidence comes from."
          lede="The sources differ by workspace. The stewardship engine works from a versioned knowledge base; Ari's conversational answers cite the literature and guidance they rely on."
        />
        <SpecList
          rows={[
            {
              term: "Peer-reviewed literature",
              detail: "In Ari mode, retrieval runs through live research sources: PubMed, bioRxiv and medRxiv preprints, ClinicalTrials.gov, ChEMBL and Open Targets. Each claim is cited by title, journal and DOI so it can be traced to the paper it rests on. ER mode skips retrieval and says so at the top of the answer.",
            },
            {
              term: "Society guidelines",
              detail: (
                <>
                  Professional society guidance, for example the IDSA and ATS guidelines that anchor each infection syndrome in Ari AMR, with the guideline named next to the recommendation. Stewardship practice follows the IDSA and SHEA programme guidelines
                  <Cite n={2} />.
                </>
              ),
            },
            {
              term: "Antibiograms",
              detail: "Regional susceptibility profiles labelled with their source and the month they were last updated, and facility antibiograms where an institution provides its own isolate data.",
            },
            {
              term: "Versioned knowledge base",
              detail: "Ari AMR's regimens, doses and allergy rules come from a versioned knowledge base. The same inputs against the same version return the same ranked regimens, and the version is stamped on each recommendation.",
            },
          ]}
        />
      </Section>

      <Section id="references">
        <References items={REFS} />
      </Section>

      <CtaBand
        title="Question our methods"
        body="We welcome scrutiny from clinicians, pharmacists and informatics teams. Walk through how Ari answers questions from your own service."
        primary={{ label: "Request a demo", href: "/request-demo", testId: "link-science-demo" }}
        secondary={{ label: "Why stewardship matters", href: "/stewardship", testId: "link-science-stewardship" }}
      />
    </SiteLayout>
  );
}
