import { Check, Minus } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { ButtonLink, CtaBand, PageHero, Section, SectionHeader, Split, Stagger, TextLink, PhotoBand, BlendBand } from "@/components/site/system";
import { RoleVisual } from "@/components/site/visuals/solutions";

const ROLES = [
  {
    id: "physicians",
    role: "physician" as const,
    kicker: "Physicians and residents",
    title: "Answers you can check before you act on them",
    body: "ARIbots AI puts nine Ari capabilities in one place, with depth tuned to the signed-in licence. Claims arrive with their sources, so the time saved on searching is not spent re-verifying.",
    points: [
      "Evidence synthesis with numbered, clickable citations",
      "Calculators, protocol lookups and pharmacy detail in the same assistant",
      "An ER mode that skips tool calls for fast protocol answers",
      "A community of verified clinicians for the cases that need another set of eyes",
    ],
    link: { href: "/products/aribots", label: "Explore ARIbots AI" },
  },
  {
    id: "stewardship",
    role: "pharmacy" as const,
    kicker: "Pharmacists and stewardship teams",
    title: "A defensible regimen, with the reasoning written down",
    body: "Ari AMR follows a case from screen to start to reassessment. The therapy engine is deterministic and versioned, and it states the antibiogram it used, the allergy assessment and the renal adjustment.",
    points: [
      "Expected coverage against a named differential",
      "Allergy cross-reactivity assessed rather than assumed",
      "Doses adjusted to creatinine clearance",
      "A prompt to reassess and de-escalate once results return",
    ],
    link: { href: "/products/ari-amr", label: "Explore Ari AMR" },
  },
  {
    id: "care-teams",
    role: "care" as const,
    kicker: "Care teams and nursing",
    title: "One record, from check-in to follow-up",
    body: "Ari EMR keeps the chart, the schedule, orders, the in-basket and the bill on one database. Ari helps at the documentation step and marks where clinician input is still needed.",
    points: [
      "Problems, medications, allergies, vitals and results on one screen",
      "SOAP notes drafted from the encounter, then edited and signed by the clinician",
      "Results, messages and tasks routed to the person who needs to act",
    ],
    link: { href: "/products/ari-emr", label: "Explore Ari EMR" },
  },
  {
    id: "leaders",
    role: "leaders" as const,
    kicker: "Health-system leaders and IT",
    title: "Safeguards that are built in, not configured",
    body: "Every workspace shares one AI model setting, one sign-in and one set of controls. The PHI guard and the audit trail run the same way on the web, on mobile and in the EMR.",
    points: [
      "Identifiers screened on the server before a request reaches the model",
      "Ari calls logged with a hash of the question, never its text",
      "Sessions and records in Postgres, shared by every running instance",
      "Administrator actions checked against the signed-in account on the server",
    ],
    link: { href: "/security", label: "Read about security" },
    second: { href: "/platform", label: "See the platform" },
  },
];

type Fit = "yes" | "part" | "no";
const FIT_ROWS: { need: string; aribots: Fit; amr: Fit; emr: Fit }[] = [
  { need: "Cited answers to clinical questions", aribots: "yes", amr: "part", emr: "part" },
  { need: "Empiric and targeted antimicrobial therapy", aribots: "part", amr: "yes", emr: "no" },
  { need: "Facility antibiogram and formulary", aribots: "no", amr: "yes", emr: "no" },
  { need: "Charting, scheduling and orders", aribots: "no", amr: "no", emr: "yes" },
  { need: "Note drafting and code suggestions", aribots: "no", amr: "no", emr: "yes" },
  { need: "Peer discussion with verified clinicians", aribots: "yes", amr: "no", emr: "no" },
  { need: "PHI guard and audit log", aribots: "yes", amr: "yes", emr: "yes" },
  { need: "iOS, Android and web apps", aribots: "yes", amr: "yes", emr: "yes" },
];

function FitMark({ fit }: { fit: Fit }) {
  if (fit === "yes")
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#e2f1ed] text-[#0f766e]" aria-label="Yes">
        <Check className="h-4 w-4" />
      </span>
    );
  if (fit === "part")
    return (
      <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-[#6b8089]" aria-label="Through Ari">
        via Ari
      </span>
    );
  return <Minus className="mx-auto h-4 w-4 text-[#c9d6d1]" aria-label="No" />;
}

export default function SolutionsPage() {
  return (
    <SiteLayout
      title="Solutions by role | ARIbots"
      description="How physicians, pharmacists and stewardship teams, care teams and health-system leaders use ARIbots AI, Ari AMR and Ari EMR."
    >
      <PageHero
        kicker="Solutions"
        title="Built around the people who carry care forward"
        lede="Each role meets the platform through the workspace that fits its work. The safeguards and the evidence standard underneath are the same for all of them."
        actions={
          <>
            <ButtonLink href="/request-demo" arrow testId="link-solutions-demo">
              Request a demo
            </ButtonLink>
            <button
              type="button"
              onClick={() => document.getElementById("fit")?.scrollIntoView({ behavior: "smooth", block: "start" })}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-[#c9d6d1] bg-white/70 px-6 py-3 text-[15px] font-semibold text-[#0c2230] transition-all duration-200 hover:border-[#0c2230]/40 hover:bg-white"
              data-testid="link-solutions-fit"
            >
              Which workspace fits
            </button>
          </>
        }
        meta={["4 roles", "3 workspaces", "1 set of safeguards"]}
        aside={<RoleVisual role="physician" />}
      />
      <PhotoBand photos={[{ name: "physician-tablet", alt: "A physician reading clinical results on a tablet", label: "Physicians" }, { name: "clinical-pharmacist", alt: "A clinical pharmacist at a hospital pharmacy computer", label: "Pharmacists" }, { name: "ward-round", alt: "Clinicians on a ward round reviewing a chart", label: "Care teams" }]} />

      {ROLES.map((r, i) => (
        <Section key={r.id} id={r.id} tone={i % 2 === 0 ? "paper" : "tint"}>
          <Split
            index={String(i + 1).padStart(2, "0")}
            kicker={r.kicker}
            title={r.title}
            body={r.body}
            points={r.points}
            reverse={i % 2 === 1}
            visual={<RoleVisual role={r.role} />}
            action={
              <div className="flex flex-wrap gap-6">
                <TextLink href={r.link.href} testId={`link-solutions-${r.id}`}>
                  {r.link.label}
                </TextLink>
                {r.second && (
                  <TextLink href={r.second.href} testId={`link-solutions-${r.id}-2`}>
                    {r.second.label}
                  </TextLink>
                )}
              </div>
            }
          />
        </Section>
      ))}

      <BlendBand
        photo={{ name: "care-team", alt: "Three clinicians discussing a case around a tablet" }}
        kicker="Shared safeguards"
        title="Every role, one set of safeguards."
        body="The PHI guard, the citations and the audit trail sit underneath every workspace, whichever door a team comes through."
        action={<TextLink href="/security" testId="link-solutions-blend-security">How we protect clinical data</TextLink>}
      />

      <Section id="fit" tone="paper">
        <SectionHeader
          index="05"
          kicker="Which workspace fits"
          title="Start with the work your team does most"
          lede="Ari is available in all three workspaces. Where a need is marked via Ari, the workspace can answer questions about it but does not manage it as a workflow."
        />
        <div className="mt-12 overflow-x-auto rounded-2xl border border-[#dbe5e1] bg-white">
          <div className="min-w-[640px]">
            <div className="grid grid-cols-[1.6fr_repeat(3,1fr)] border-b border-[#dbe5e1] bg-[#fafbf9] px-5 py-4 font-mono text-[11px] uppercase tracking-[0.12em] text-[#6b8089]">
              <span>Need</span>
              <span className="text-center">ARIbots AI</span>
              <span className="text-center">Ari AMR</span>
              <span className="text-center">Ari EMR</span>
            </div>
            <Stagger className="divide-y divide-[#dbe5e1]">
              {FIT_ROWS.map((row) => (
                <div key={row.need} className="grid grid-cols-[1.6fr_repeat(3,1fr)] items-center px-5 py-4 text-[15px] text-[#0c2230]">
                  <span>{row.need}</span>
                  <span className="text-center"><FitMark fit={row.aribots} /></span>
                  <span className="text-center"><FitMark fit={row.amr} /></span>
                  <span className="text-center"><FitMark fit={row.emr} /></span>
                </div>
              ))}
            </Stagger>
          </div>
        </div>
      </Section>

      <CtaBand
        title="Talk to a clinician on our team"
        body="Tell us your role and the work you want help with. We will show you the workspace that fits, on your own questions."
        primary={{ label: "Request a demo", href: "/request-demo", testId: "link-solutions-cta-demo" }}
        secondary={{ label: "How Ari works", href: "/how-it-works", testId: "link-solutions-cta-hiw" }}
      />
    </SiteLayout>
  );
}
