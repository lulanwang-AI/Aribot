import { useEffect, useState, type ReactNode } from "react";
import { BookOpen, Brain, ClipboardList, FileText, FlaskConical, Pill, Shield, Stethoscope } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import {
  ButtonLink,
  CtaBand,
  Kicker,
  PageHero,
  Reveal,
  Section,
  Stagger,
  PhotoBand,
} from "@/components/site/system";

const TOC = [
  { id: "wp-abstract", n: "", title: "Abstract" },
  { id: "wp-problem", n: "1", title: "The problem" },
  { id: "wp-architecture", n: "2", title: "Architecture" },
  { id: "wp-validation", n: "3", title: "Validation methodology" },
  { id: "wp-case", n: "4", title: "Case study" },
  { id: "wp-regulatory", n: "5", title: "Regulatory and compliance" },
  { id: "wp-future", n: "6", title: "Future directions" },
  { id: "wp-conclusion", n: "7", title: "Conclusion" },
];

const PROBLEMS = [
  {
    title: "Cognitive Overload",
    body: "The average hospitalist manages 15–20 inpatients simultaneously. Each patient generates approximately 100 new data points per day across labs, imaging, vitals, nursing notes, and specialist consultations. Traditional CDS provides alerts without context prioritization, contributing to a documented 96% alert override rate.",
  },
  {
    title: "Diagnostic Complexity",
    body: "Approximately 12 million Americans experience a diagnostic error annually (National Academy of Medicine, 2015). Complex cases involving rare diseases, atypical presentations, or multi-system involvement are particularly vulnerable, precisely where CDS could provide the most value.",
  },
  {
    title: "Therapeutic Contradiction",
    body: "Patients with multiple comorbidities frequently require medications or interventions that conflict. Consider anticoagulation management in a patient with triple-positive antiphospholipid syndrome and a history of heparin-induced thrombocytopenia: standard pathways are contraindicated, requiring nuanced expertise that basic CDS tools cannot provide.",
  },
  {
    title: "Information Fragmentation",
    body: "Critical clinical data exists across disparate systems: EHRs, PACS imaging, laboratory information systems, genomic databases, and external registries. No single physician can synthesize all relevant data for complex cases in real time.",
  },
  {
    title: "Alert Fatigue",
    body: "When 90%+ of alerts are overridden, the system has become noise rather than signal. High-sensitivity, low-specificity alerting actively degrades clinical decision-making rather than supporting it.",
  },
];

const AGENTS = [
  { icon: Brain, title: "Diagnostic Reasoning Agent", body: "Evaluates differential diagnoses against presented evidence, identifies reasoning gaps, and suggests additional workup when the evidence base is insufficient." },
  { icon: Pill, title: "Pharmacotherapy Agent", body: "Performs deep medication reconciliation across all active prescriptions, evaluates drug-drug interactions at the molecular pathway level, and validates dosing against renal/hepatic function parameters." },
  { icon: BookOpen, title: "Evidence Synthesis Agent", body: "Continuously cross-references clinical decisions against current literature, clinical trials, and institutional protocols. Reasons about evidence quality and real-world applicability." },
  { icon: ClipboardList, title: "Documentation Agent", body: "Generates compliant clinical documentation (SOAP notes, referral letters, discharge summaries) that accurately reflects the clinical reasoning process." },
];

const STAGES = [
  { stage: "Stage 1", label: "Internal Consistency Check", desc: "The recommendation is evaluated against the patient's complete clinical context for logical consistency." },
  { stage: "Stage 2", label: "Evidence Grounding", desc: "Each factual claim in the recommendation is traced to its source evidence with confidence scoring." },
  { stage: "Stage 3", label: "Safety Boundary Check", desc: "The recommendation is evaluated against known contraindications, black-box warnings, and institutional safety protocols." },
];

const DIMENSIONS = [
  { label: "Diagnostic Accuracy", desc: "Concordance between AI-suggested differentials and final confirmed diagnoses." },
  { label: "Therapeutic Appropriateness", desc: "Expert panel evaluation of medication and intervention recommendations." },
  { label: "Safety Profile", desc: "Rate of potentially harmful recommendations across all system outputs." },
  { label: "Reasoning Quality", desc: "Assessment of the logical chain connecting evidence to conclusion." },
  { label: "Clinical Utility", desc: "Measured by time-to-decision reduction and physician cognitive load surveys." },
];

const COMPLEX_CASES = [
  "Autoimmune overlap syndromes with contradictory treatment requirements",
  "Oncology patients with renal impairment requiring dose-adjusted chemotherapy",
  "Rare coagulopathies (e.g., APS with HIT history) requiring non-standard anticoagulation strategies",
  "Pediatric patients with adult-onset disease presentations",
  "Polypharmacy patients (10+ concurrent medications) with emergent surgical needs",
];

const CONTRAINDICATED = [
  { drug: "Heparin / Enoxaparin", reason: "Contraindicated due to HIT history" },
  { drug: "Direct oral anticoagulants (DOACs)", reason: "Contraindicated in triple-positive APS per TRAPS trial data showing increased thrombotic events" },
  { drug: "Standard warfarin bridging", reason: "Requires heparin bridging, which is contraindicated" },
];

const RECOMMENDED = [
  "Fondaparinux 7.5mg subcutaneous daily for acute bridging",
  "Transition to warfarin with an INR target of 2.5–3.5 (elevated target appropriate for triple-positive APS)",
  "Hydroxychloroquine 200mg daily as adjunctive therapy for APS",
  "Serial anti-Xa monitoring during the bridging period",
];

const REGULATORY = [
  { icon: Shield, title: "HIPAA Compliance", body: "All patient data is encrypted at rest (AES-256) and in transit (TLS 1.3). AI inference operates within HIPAA-compliant compute environments. No patient data leaves institutional infrastructure." },
  { icon: FlaskConical, title: "SOC 2 compliant", body: "Controls are designed around the SOC 2 trust service criteria: security, availability, processing integrity, confidentiality and privacy. See the security page for the controls that are on by default." },
  { icon: FileText, title: "FDA Regulatory Pathway", body: "Positioned as a clinical decision support tool under the 21st Century Cures Act, supporting rather than replacing physician decision-making. All recommendations are advisory with full reasoning transparency." },
  { icon: ClipboardList, title: "Immutable Audit Trail", body: "Every interaction, recommendation, and physician response is logged with immutable timestamps, providing complete medicolegal defensibility and supporting institutional quality improvement." },
];

const FUTURE = [
  { title: "Genomic Integration", body: "Deep integration with pharmacogenomic databases to provide patient-specific drug metabolism predictions, enabling truly personalized therapeutic recommendations." },
  { title: "Imaging AI Synthesis", body: "Integration with radiology AI models to incorporate imaging findings directly into the clinical reasoning chain, moving beyond text-based radiology report parsing." },
  { title: "Multi-Institutional Federated Learning", body: "Federated learning across institutional deployments, enabling the system to learn from diverse patient populations while maintaining strict data privacy boundaries. No raw patient data crosses institutional boundaries; only model weight updates that have passed differential privacy audits." },
  { title: "Specialty Expansion", body: "Extension of specialty-specific agent configurations to cover all major medical specialties, including rare disease panels, transplant medicine, and complex surgical planning." },
  { title: "Real-Time Clinical Trial Matching", body: "Automated identification of patients who meet eligibility criteria for active clinical trials, with AI-assisted consent documentation and regulatory compliance tracking." },
];

/** Tracks which article section is currently being read. */
function useActiveSection(ids: string[]) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-20% 0px -65% 0px", threshold: 0 },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [ids]);
  return active;
}

function Toc({ active }: { active: string }) {
  return (
    <nav aria-label="Contents" className="sticky top-28" data-testid="whitepaper-toc">
      <Kicker>Contents</Kicker>
      <ol className="mt-5 space-y-0.5 border-l border-[#dbe5e1]">
        {TOC.map((t) => {
          const on = active === t.id;
          return (
            <li key={t.id}>
              <a
                href={`#${t.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById(t.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                className={`-ml-px flex gap-3 border-l-2 py-1.5 pl-4 text-[14px] transition-colors ${
                  on ? "border-[#0f766e] font-semibold text-[#0c2230]" : "border-transparent text-[#6b8089] hover:text-[#0c2230]"
                }`}
              >
                <span className="w-4 font-mono text-[12px] text-[#0f766e]">{t.n}</span>
                {t.title}
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function H2({ id, n, children }: { id: string; n: string; children: ReactNode }) {
  return (
    <Reveal>
      <div id={id} className="scroll-mt-28 pt-4">
        <div className="font-mono text-[12px] uppercase tracking-[0.16em] text-[#0f766e]">Section {n}</div>
        <h2 className="mt-2 font-display text-[1.9rem] font-medium leading-[1.15] tracking-[-0.015em] text-[#0c2230] md:text-[2.2rem]">{children}</h2>
      </div>
    </Reveal>
  );
}

function H3({ children }: { children: ReactNode }) {
  return <h3 className="mt-10 font-display text-[1.35rem] font-medium tracking-[-0.01em] text-[#0c2230]">{children}</h3>;
}

function P({ children }: { children: ReactNode }) {
  return <p className="mt-5 text-[17px] leading-[1.75] text-[#3d5561]">{children}</p>;
}

function Bullet({ children, tone = "accent" }: { children: ReactNode; tone?: "accent" | "warn" | "ok" }) {
  const dot = tone === "warn" ? "bg-[#b45309]" : tone === "ok" ? "bg-[#0f766e]" : "bg-[#0f766e]/60";
  return (
    <li className="flex gap-3 text-[16px] leading-relaxed text-[#3d5561]">
      <span className={`mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
      <span>{children}</span>
    </li>
  );
}

export default function Whitepaper() {
  const active = useActiveSection(TOC.map((t) => t.id));

  return (
    <SiteLayout
      title="Technical white paper | ARIbots"
      description="The ARIbots technical white paper: clinical AI architecture, verification, safety gates and the three connected workspaces."
    >
      <PageHero
        kicker="Technical whitepaper"
        title="From Probability to Certainty: Agentic AI Architecture for Clinical Decision Support"
        lede="How multi-agent AI orchestration transforms clinical reasoning validation, complex case management, and healthcare documentation."
        meta={["7 sections", "About 15 minute read", "Clinical AI architecture"]}
        actions={
          <>
            <ButtonLink href="/request-demo" arrow testId="link-whitepaper-demo">Request a demo</ButtonLink>
            <ButtonLink href="/security" variant="secondary" testId="link-whitepaper-security">Security and compliance</ButtonLink>
          </>
        }
      />

      <PhotoBand photos={[{ name: "physician-desk", alt: "A physician working at a computer in a clinic office", label: "Clinical practice" }, { name: "lab-microscope", alt: "A scientist examining a sample under a microscope beside a data screen", label: "Evidence" }]} />

      <Section id="article" tone="paper">
        <div className="grid gap-12 lg:grid-cols-[14rem_1fr] lg:gap-16">
          <aside className="hidden lg:block">
            <Toc active={active} />
          </aside>

          <article className="max-w-[68ch]" data-testid="whitepaper-article">
            <Reveal>
              <div id="wp-abstract" className="scroll-mt-28 rounded-2xl border-l-[3px] border-[#0f766e] bg-[#f0f5f3] p-6 md:p-8">
                <div className="font-mono text-[12px] uppercase tracking-[0.16em] text-[#0f766e]">Abstract</div>
                <p className="mt-3 font-display text-[18px] leading-[1.7] text-[#0c2230]">
                  Clinical decision support systems have historically operated as passive reference tools, surfacing alerts and contraindication warnings without deeply engaging in the clinical reasoning process. While these systems reduce certain categories of preventable errors, they fail to address the exponentially growing complexity of modern medicine: multi-morbidity presentations, rare disease interactions, genomic-informed therapeutics, and cognitive burden on clinicians. This paper presents a fundamentally different paradigm: an agentic AI architecture purpose-built for clinical environments where standard pattern matching is insufficient, deploying specialized AI agents that independently validate clinical reasoning chains, cross-reference multi-modal data sources, and provide transparent audit trails for every recommendation.
                </p>
              </div>
            </Reveal>

            <div className="mt-20">
              <H2 id="wp-problem" n="1">The Problem: Why Traditional CDS Falls Short</H2>
              <P>Modern clinical environments face an unprecedented convergence of challenges that legacy clinical decision support systems were never designed to handle.</P>
              <Stagger className="mt-8 space-y-4">
                {PROBLEMS.map((item) => (
                  <div key={item.title} className="rounded-2xl border border-[#dbe5e1] bg-white p-6">
                    <h3 className="text-[17px] font-semibold text-[#0c2230]">{item.title}</h3>
                    <p className="mt-2 text-[15px] leading-relaxed text-[#3d5561]">{item.body}</p>
                  </div>
                ))}
              </Stagger>
            </div>

            <div className="mt-20">
              <H2 id="wp-architecture" n="2">Architecture: Agentic Clinical Intelligence</H2>
              <P>The architecture departs from the monolithic model approach that characterizes most healthcare AI systems. Instead, it employs a multi-agent orchestration framework where specialized AI agents collaborate to validate, cross-reference, and synthesize clinical information.</P>

              <H3>2.1 Multi-Agent Orchestration Layer</H3>
              <Stagger className="mt-6 grid gap-4 sm:grid-cols-2">
                {AGENTS.map((a) => (
                  <div key={a.title} className="h-full rounded-2xl border border-[#dbe5e1] bg-white p-5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e2f1ed] text-[#0f766e]">
                        <a.icon className="h-4 w-4" />
                      </span>
                      <h4 className="text-[15px] font-semibold text-[#0c2230]">{a.title}</h4>
                    </div>
                    <p className="mt-3 text-[14px] leading-relaxed text-[#3d5561]">{a.body}</p>
                  </div>
                ))}
              </Stagger>

              <H3>2.2 Three-Stage Validation Pipeline</H3>
              <ol className="mt-6 space-y-3">
                {STAGES.map((s, i) => (
                  <Reveal as="li" key={s.stage} delay={i * 0.08} className="flex items-start gap-4 rounded-2xl border border-[#dbe5e1] bg-white p-5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#0f766e]/30 font-mono text-[13px] text-[#0f766e]">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#6b8089]">{s.stage}</div>
                      <div className="text-[15px] font-semibold text-[#0c2230]">{s.label}</div>
                      <p className="mt-1 text-[14px] leading-relaxed text-[#3d5561]">{s.desc}</p>
                    </div>
                  </Reveal>
                ))}
              </ol>

              <H3>2.3 Transparent Reasoning Chains</H3>
              <P>Unlike "black box" AI systems, the architecture exposes its complete reasoning chain for every recommendation. Physicians can inspect why a particular diagnostic pathway was suggested, what evidence supports it, and what alternative approaches were considered and rejected. This transparency is essential for clinical trust and medicolegal defensibility.</P>
            </div>

            <div className="mt-20">
              <H2 id="wp-validation" n="3">Clinical Validation Methodology</H2>
              <H3>3.1 Five-Dimensional Evaluation Framework</H3>
              <P>Clinical AI cannot be evaluated on accuracy alone. A five-dimensional evaluation framework ensures comprehensive quality assessment:</P>
              <dl className="mt-6 divide-y divide-[#dbe5e1] border-y border-[#dbe5e1]">
                {DIMENSIONS.map((d) => (
                  <div key={d.label} className="grid gap-1 py-4 sm:grid-cols-[13rem_1fr] sm:gap-6">
                    <dt className="text-[15px] font-semibold text-[#0c2230]">{d.label}</dt>
                    <dd className="text-[15px] leading-relaxed text-[#3d5561]">{d.desc}</dd>
                  </div>
                ))}
              </dl>

              <H3>3.2 Complex Case Validation</H3>
              <P>Standard CDS validation often uses straightforward clinical scenarios. Validation specifically targets complex, multi-morbidity cases where traditional CDS is known to fail:</P>
              <ul className="mt-5 space-y-2.5">
                {COMPLEX_CASES.map((c) => (
                  <Bullet key={c}>{c}</Bullet>
                ))}
              </ul>

              <H3>3.3 Continuous Learning with Safety Rails</H3>
              <P>Agents improve through physician feedback loops, but all learning is constrained by safety boundaries. No model update can relax contraindication rules, reduce safety check stringency, or modify regulatory compliance parameters. System improvement never compromises patient safety.</P>
            </div>

            <div className="mt-20">
              <H2 id="wp-case" n="4">Case Study: Complex Anticoagulation Management</H2>
              <Reveal>
                <div className="mt-8 rounded-2xl border border-[#dbe5e1] bg-white p-6">
                  <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#0f766e]">
                    <Stethoscope className="h-4 w-4" />
                    Representative case
                  </div>
                  <p className="mt-3 text-[15px] leading-relaxed text-[#3d5561]">
                    <strong className="text-[#0c2230]">Patient Profile:</strong> 62-year-old female presenting with acute left lower extremity deep vein thrombosis. Medical history significant for triple-positive antiphospholipid syndrome (APS), Factor V Leiden heterozygosity, and prior episode of heparin-induced thrombocytopenia (HIT).
                  </p>
                </div>
              </Reveal>

              <H3>Clinical Challenge</H3>
              <P>This patient requires therapeutic anticoagulation, but the standard pathways are systematically contraindicated:</P>
              <ul className="mt-5 space-y-2.5 rounded-2xl border-l-[3px] border-[#b45309] bg-[#fdf6ec] p-5">
                {CONTRAINDICATED.map((c) => (
                  <Bullet key={c.drug} tone="warn">
                    <strong className="text-[#0c2230]">{c.drug}:</strong> {c.reason}
                  </Bullet>
                ))}
              </ul>

              <H3>Multi-Agent Response</H3>
              <P>The Pharmacotherapy Agent identified fondaparinux as the appropriate bridging anticoagulant, a synthetic Factor Xa inhibitor with negligible HIT cross-reactivity. The Evidence Synthesis Agent confirmed this recommendation against current ASH guidelines and institutional protocols. The system recommended:</P>
              <ul className="mt-5 space-y-2.5 rounded-2xl border-l-[3px] border-[#0f766e] bg-[#e2f1ed]/60 p-5">
                {RECOMMENDED.map((r) => (
                  <Bullet key={r} tone="ok">{r}</Bullet>
                ))}
              </ul>

              <Reveal>
                <p className="mt-8 border-t border-[#dbe5e1] pt-6 text-[16px] leading-[1.75] text-[#3d5561]">
                  <strong className="text-[#0c2230]">Outcome:</strong> A traditional CDS system would have flagged the DVT for anticoagulation and potentially issued a contraindication alert for heparin, but would not have navigated the complex pharmacologic decision tree to arrive at the fondaparinux bridging strategy. The multi-agent approach provided the treating physician with a validated, evidence-based treatment plan within minutes.
                </p>
              </Reveal>
            </div>

            <div className="mt-20">
              <H2 id="wp-regulatory" n="5">Regulatory &amp; Compliance Framework</H2>
              <Stagger className="mt-8 grid gap-4 sm:grid-cols-2">
                {REGULATORY.map((r) => (
                  <div key={r.title} className="h-full rounded-2xl border border-[#dbe5e1] bg-white p-5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e2f1ed] text-[#0f766e]">
                        <r.icon className="h-4 w-4" />
                      </span>
                      <h4 className="text-[15px] font-semibold text-[#0c2230]">{r.title}</h4>
                    </div>
                    <p className="mt-3 text-[14px] leading-relaxed text-[#3d5561]">{r.body}</p>
                  </div>
                ))}
              </Stagger>
              <P>
                <strong className="text-[#0c2230]">EHR Integration:</strong> The record model follows HL7 FHIR resources so it can be mapped to major EHR platforms. The scope of each integration is agreed with the site.
              </P>
            </div>

            <div className="mt-20">
              <H2 id="wp-future" n="6">Future Directions</H2>
              <dl className="mt-8 divide-y divide-[#dbe5e1] border-y border-[#dbe5e1]">
                {FUTURE.map((f) => (
                  <Reveal key={f.title}>
                    <div className="py-5">
                      <dt className="text-[16px] font-semibold text-[#0c2230]">{f.title}</dt>
                      <dd className="mt-1.5 text-[15px] leading-relaxed text-[#3d5561]">{f.body}</dd>
                    </div>
                  </Reveal>
                ))}
              </dl>
            </div>

            <div className="mt-20">
              <H2 id="wp-conclusion" n="7">Conclusion</H2>
              <P>The gap between what clinical decision support promises and what it delivers has persisted for decades. Alert fatigue, cognitive overload, and diagnostic complexity continue to challenge healthcare delivery despite billions invested in health IT infrastructure.</P>
              <P>The agentic AI architecture presented here represents a paradigm shift: from passive alerting to active clinical reasoning support. By deploying specialized AI agents that validate reasoning chains, synthesize multi-modal evidence, and provide transparent audit trails, this approach addresses the fundamental limitations of traditional CDS.</P>
              <P>We measure that alignment with blinded clinician review of Ari's answers before each change ships. Our evaluation method and its limits are set out on the Science page.</P>
              <P>The path from probability to certainty in clinical AI requires more than larger models or more training data. It requires an architecture that mirrors the collaborative, multi-specialty reasoning process that defines excellent clinical care.</P>
            </div>
          </article>
        </div>
      </Section>

      <CtaBand
        title="Ready to transform clinical workflows?"
        body="See how Ari integrates with your institution's clinical infrastructure and supports your physicians in real time."
        primary={{ label: "Request a demo", href: "/request-demo", testId: "button-cta-join" }}
        secondary={{ label: "How Ari works", href: "/how-it-works", testId: "link-whitepaper-how" }}
      />
    </SiteLayout>
  );
}
