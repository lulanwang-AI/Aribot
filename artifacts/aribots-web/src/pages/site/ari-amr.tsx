import {
  ClipboardList,
  Clock,
  Droplets,
  FlaskConical,
  Grid3x3,
  History,
  Scale,
  ShieldAlert,
  Syringe,
} from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import {
  ButtonLink,
  Card,
  CardGrid,
  Cite,
  CountUp,
  CtaBand,
  PageHero,
  References,
  Reveal,
  Section,
  SectionHeader,
  Stagger,
  Statement,
  Steps,
  TextLink,
  PhotoBand,
  BlendBand,
} from "@/components/site/system";
import { AntibiogramVisual, ReviewVisual } from "@/components/site/visuals/amr";

/**
 * Public product page for Ari AMR (/products/ari-amr, also /ari-amr and /amr).
 *
 * The audience is the people who sign off on a stewardship programme:
 * pharmacy directors, ID physicians and committee chairs. The page argues
 * the way the product does, by saying exactly what is measured, where the
 * susceptibility figures come from, and what the engine will not claim.
 * No customer names, no invented results.
 *
 * Every claim is checkable against the shipped types: the fourteen intake
 * questions are Q1 to Q14 on `Intake`, the reported figures are fields on
 * `StewardshipMetrics`, and the regimen guarantees are fields on
 * `RegimenRecommendation`.
 */

const HOW_IT_WORKS = [
  {
    meta: "Before the first dose",
    title: "Screen: fourteen questions, asked once",
    body:
      "Symptoms and onset, where the patient lives, travel, sick contacts, the suspected source, comorbidities, current medicines and any antibiotics in the last 90 days, allergies with the actual reaction, care setting, home environment, urinary catheter, tracheostomy, ventilator and implanted hardware. Each answer reweights the organism differential rather than adding to a score.",
  },
  {
    meta: "At the point of prescribing",
    title: "Start: ranked empiric regimens, dose already worked out",
    body:
      "Each option arrives with its agents, the route, the dose adjusted for creatinine clearance, the planned duration and the monitoring that goes with it. The narrowest regimen that still meets the coverage target is marked recommended, and the ranking says in words why it won.",
  },
  {
    meta: "48 to 72 hours later",
    title: "Reassess: one recorded decision",
    body:
      "The checkpoint is booked the moment therapy starts. Cultures, susceptibilities and how the patient has responded go in. One decision comes out: stop, narrow, continue, escalate or switch to oral, with the stop date attached.",
  },
];

const METRICS = [
  {
    title: "Days of therapy",
    meta: "Therapy days, by agent and by case",
    body: "Antimicrobial days accumulated per agent per patient. Reported as a count rather than as a rate against a patient-days figure the app does not hold.",
  },
  {
    title: "De-escalation rate",
    meta: "Share of empiric courses",
    body: "Empiric courses narrowed or stopped at the 48 to 72 hour review, rather than continued on the original agent by default. The stop rate is carried alongside it.",
  },
  {
    title: "Broad-spectrum share",
    meta: "Share of all therapy days",
    body: "Days on broad, extended and reserve tier agents as a proportion of all therapy days, with the raw day count printed next to the ratio so the denominator is never hidden.",
  },
  {
    title: "IV to oral candidates",
    meta: "Courses meeting the oral switch criteria",
    body: "Courses that clear the oral bioavailability, absorption and tolerating-oral criteria. Each opens to the case, where the review record shows whether the switch was made.",
  },
  {
    title: "Restricted agent use",
    meta: "Cases per restricted agent",
    body: "Cases carrying an agent that needs stewardship pre-authorisation, each with the indication documented at the time it was started.",
  },
  {
    title: "Review timeliness",
    meta: "Completed, due and overdue",
    body: "How many 48 to 72 hour reviews are complete, how many are inside their window, and how many are running past it. Each overdue case carries its own clock.",
  },
];

const DEFENSIBLE = [
  {
    icon: FlaskConical,
    title: "Expected coverage against a named differential",
    body: "Every regimen states the weighted percent of the differential it is expected to cover, organism by organism, and marks what it misses. Each organism is listed with the reason it is there.",
  },
  {
    icon: Grid3x3,
    title: "The antibiogram, and where it came from",
    body: "Susceptibility figures carry the region, the data source and the month they were last updated. Facility CLSI-interpreted data is labelled as such, and a region on a shipped default profile is labelled as that.",
  },
  {
    icon: ShieldAlert,
    title: "Allergy cross-reactivity assessed, not assumed",
    body: "An allergy is read as a reaction and a severity, not a checkbox. Cross-reactivity is scored by class with the published risk where one exists: contraindicated, avoid, or acceptable with caution.",
  },
  {
    icon: Droplets,
    title: "Doses adjusted to creatinine clearance",
    body: "Renal dosing is applied from the patient's clearance and the band that produced the dose is printed next to it. Dialysis, hepatic impairment and pregnancy caveats are carried with the dose.",
  },
  {
    icon: Scale,
    title: "A stated spectrum cost",
    body: "Each regimen carries the ecological cost of its agents. Broadening is a visible trade rather than a silent one, which is what makes narrowest-adequate-first defensible to a committee.",
  },
  {
    icon: History,
    title: "Deterministic and versioned",
    body: "The same intake against the same antibiogram and knowledge base version returns the same ranked regimens, and that version is stamped on the recommendation. No generated prose dressed up as a rule.",
  },
];

const WARD_REALITIES = [
  {
    icon: Syringe,
    title: "Empiric therapy starts before the cultures",
    body: "The first dose is given against a differential, not an organism: the syndrome, the care setting, this patient's exposures and the local resistance pattern, in the few minutes that exist.",
  },
  {
    icon: Clock,
    title: "The 48 to 72 hour window decides the course",
    body: "By then the culture is back and the patient has declared themselves. Miss the window and a broad empiric course quietly becomes a seven-day one.",
  },
  {
    icon: ClipboardList,
    title: "Nothing on a ward schedules that conversation",
    body: "Handovers move and teams change. Ari AMR makes the review a booked decision with a due time, a checklist and one recorded outcome.",
  },
];

const REFERENCES = [
  {
    n: 1,
    text: "Antimicrobial Resistance Collaborators. Global burden of bacterial antimicrobial resistance in 2019: a systematic analysis. Lancet. 2022;399:629-655.",
    href: "https://doi.org/10.1016/S0140-6736(21)02724-0",
    id: "doi:10.1016/S0140-6736(21)02724-0",
  },
  {
    n: 2,
    text: "Barlam TF, Cosgrove SE, Abbo LM, et al. Implementing an antibiotic stewardship program: guidelines by the Infectious Diseases Society of America and the Society for Healthcare Epidemiology of America. Clin Infect Dis. 2016;62:e51-77.",
    href: "https://doi.org/10.1093/cid/ciw118",
    id: "doi:10.1093/cid/ciw118",
  },
];

export default function AriAmrPage() {
  return (
    <SiteLayout
      loginHref="/sign-in?product=amr"
      title="Ari AMR | Antimicrobial Stewardship by ARIbots"
      description="Ari AMR supports evidence-based antimicrobial stewardship with case intake, ranked empiric regimens, antibiograms, and auditable 48-to-72-hour review."
    >
      <PageHero
        kicker="Ari AMR · Antimicrobial stewardship"
        title="Get the empiric agent right on the first dose. Narrow it on the third day."
        lede="Ari ranks empiric regimens against the organisms this patient is likely to have and the resistance pattern where they live, and puts the narrowest adequate one first. Then it drives the 48 to 72 hour decision that usually gets skipped."
        actions={
          <>
            <ButtonLink href="/sign-in?product=amr" arrow testId="link-hero-signin">Sign in</ButtonLink>
            <ButtonLink href="/guidance" variant="secondary" testId="link-hero-guidance">See how it decides</ButtonLink>
            <ButtonLink href="/sign-in?product=amr" variant="secondary" testId="link-hero-demo">Try demo access</ButtonLink>
          </>
        }
        meta={["Deterministic", "Versioned knowledge base", "Runs on your antibiogram", "Demo uses seeded sample data"]}
        aside={<AntibiogramVisual />}
      />
      <PhotoBand photos={[{ name: "clinical-pharmacist", alt: "A clinical pharmacist working at a hospital pharmacy computer", label: "Stewardship pharmacists" }]} />

      <Section id="why" tone="tint">
        <div className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <SectionHeader
            index="01"
            kicker="Why stewardship"
            title="Resistance is shaped one prescription at a time"
            lede={
              <>
                The IDSA and SHEA guideline names prospective audit and feedback and preauthorisation as core stewardship
                interventions<Cite n={2} />. Both depend on someone reviewing the course at the right moment. Ari AMR books that moment
                and records what was decided.
              </>
            }
            action={<TextLink href="/stewardship" testId="link-amr-stewardship">The full context</TextLink>}
          />
          <Reveal delay={0.1}>
            <div className="rounded-2xl border border-[#dbe5e1] bg-white p-8">
              <div className="font-display text-[3.4rem] font-medium leading-none tracking-[-0.02em] text-[#0c2230]">
                <CountUp value={1.27} decimals={2} suffix="M" />
                <Cite n={1} />
              </div>
              <p className="mt-4 text-[15px] leading-relaxed text-[#3d5561]">
                Deaths worldwide directly attributable to bacterial antimicrobial resistance in 2019.
              </p>
            </div>
          </Reveal>
        </div>
      </Section>

      <BlendBand
        id="organism"
        side="left"
        photo={{ name: "bacterial-colonies", alt: "Bacterial colonies growing on a blood agar plate in a microbiology laboratory" }}
        kicker="When the culture comes back"
        title="The organism is known. The decision should be ready."
        body="Cultures, susceptibilities and how the patient has responded go in. Ari AMR returns one decision, stop, narrow, continue, escalate or switch to oral, with the stop date attached."
      />

      <Section id="how-it-works">
        <SectionHeader
          index="02"
          kicker="How it works"
          title="Three points of contact per course"
          lede="One screening pass before the first dose, one ranked choice at the point of prescribing, one decision when the cultures come back. Nothing else asks for the clinician's time."
        />
        <div className="grid gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
          <Steps steps={HOW_IT_WORKS} />
          <Reveal delay={0.15} className="lg:mt-12">
            <ReviewVisual />
          </Reveal>
        </div>
      </Section>

      <Section id="metrics" tone="tint">
        <SectionHeader
          index="03"
          kicker="What the programme reports"
          title="Six figures a committee can open"
          lede="These are defined here rather than illustrated with numbers from somebody else's hospital, because the only ones worth reading are your own. Every figure traces back to the cases behind it."
        />
        <CardGrid items={METRICS} />
      </Section>

      <Section id="defensible">
        <SectionHeader
          index="04"
          kicker="Show the working"
          title="A recommendation a prescriber can interrogate"
          lede="Advice that cannot be taken apart is advice a clinician is right not to trust. Every regimen shows its working before anyone is asked to accept it."
        />
        <CardGrid items={DEFENSIBLE} columns={2} />
      </Section>

      <Section id="wards" tone="deep" photo={{ name: "hallway-consult", alt: "Two clinicians consulting a chart in a hospital corridor", blend: "center" }}>
        <Statement attribution="Built for the way wards work">
          Stewardship is won or lost in a window nobody schedules. Ari AMR puts it on the list.
        </Statement>
        <Stagger className="mt-14 grid gap-5 md:grid-cols-3">
          {WARD_REALITIES.map((w) => (
            <Card key={w.title} {...w} tone="dark" />
          ))}
        </Stagger>
      </Section>

      <Section id="references" tone="tint" width="narrow">
        <References items={REFERENCES} />
      </Section>

      <CtaBand
        title="Run it on your own antibiogram"
        body="Sign in with the demo account to see a seeded ward, or book a walkthrough with a clinician on our team using your service's cases."
        primary={{ label: "Sign in", href: "/sign-in?product=amr", testId: "link-cta-signin" }}
        secondary={{ label: "See how it decides", href: "/guidance", testId: "link-cta-guidance" }}
      />
    </SiteLayout>
  );
}
