import { ClipboardCheck, FileText, FlaskConical, ShieldCheck, Stethoscope, Timer } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import {
  BarCompare,
  ButtonLink,
  CardGrid,
  Cite,
  CtaBand,
  Frame,
  PageHero,
  References,
  Section,
  SectionHeader,
  Split,
  StatRow,
  Steps,
  type Reference,
  PhotoBand,
  BlendBand,
  TextLink,
} from "@/components/site/system";

const REFS: Reference[] = [
  {
    n: 1,
    text: (
      <>
        Antimicrobial Resistance Collaborators. Global burden of bacterial antimicrobial resistance in 2019: a systematic analysis. <em>Lancet</em>. 2022;399(10325):629-655.
      </>
    ),
    href: "https://doi.org/10.1016/S0140-6736(21)02724-0",
    id: "doi:10.1016/S0140-6736(21)02724-0",
  },
  {
    n: 2,
    text: (
      <>
        GBD 2021 Antimicrobial Resistance Collaborators. Global burden of bacterial antimicrobial resistance 1990-2021: a systematic analysis with forecasts to 2050. <em>Lancet</em>. 2024;404(10459):1199-1226.
      </>
    ),
    href: "https://doi.org/10.1016/S0140-6736(24)01867-1",
    id: "doi:10.1016/S0140-6736(24)01867-1",
  },
  {
    n: 3,
    text: <>Centers for Disease Control and Prevention. Antibiotic Resistance Threats in the United States, 2019. Atlanta, GA: US Department of Health and Human Services, CDC; 2019.</>,
    href: "https://www.cdc.gov/antimicrobial-resistance/data-research/threats/index.html",
    id: "cdc.gov",
  },
  {
    n: 4,
    text: (
      <>
        Fleming-Dutra KE, Hersh AL, Shapiro DJ, et al. Prevalence of inappropriate antibiotic prescriptions among US ambulatory care visits, 2010-2011. <em>JAMA</em>. 2016;315(17):1864-1873.
      </>
    ),
    href: "https://doi.org/10.1001/jama.2016.4151",
    id: "doi:10.1001/jama.2016.4151",
  },
  {
    n: 5,
    text: (
      <>
        Barlam TF, Cosgrove SE, Abbo LM, et al. Implementing an antibiotic stewardship program: guidelines by the Infectious Diseases Society of America and the Society for Healthcare Epidemiology of America. <em>Clin Infect Dis</em>. 2016;62(10):e51-e77.
      </>
    ),
    href: "https://doi.org/10.1093/cid/ciw118",
    id: "doi:10.1093/cid/ciw118",
  },
];

function HeroFigure() {
  return (
    <Frame label="Deaths attributable to bacterial AMR">
      <div className="p-6 md:p-8">
        <div className="font-display text-[3.4rem] font-medium leading-none tracking-[-0.02em] text-[#0c2230]">
          1.27M
          <Cite n={1} />
        </div>
        <p className="mt-3 text-[15px] leading-relaxed text-[#3d5561]">
          Deaths worldwide directly attributable to bacterial antimicrobial resistance in 2019, out of 4.95 million deaths associated with it.
        </p>
        <div className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[#dbe5e1] bg-[#dbe5e1]">
          <div className="bg-[#fafbf9] p-4">
            <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#6b8089]">2050 forecast</div>
            <div className="mt-1 font-display text-2xl text-[#b45309]">1.91M</div>
          </div>
          <div className="bg-[#fafbf9] p-4">
            <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#6b8089]">US infections a year</div>
            <div className="mt-1 font-display text-2xl text-[#0c2230]">2.8M+</div>
          </div>
        </div>
        <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.12em] text-[#6b8089]">Sources: Lancet 2022, Lancet 2024, CDC 2019</p>
      </div>
    </Frame>
  );
}

const INTERVENTIONS = [
  {
    icon: ClipboardCheck,
    title: "Prospective audit and feedback",
    body: "A stewardship pharmacist or physician reviews active antibiotic courses and feeds back to the prescribing team, without restricting the first dose.",
  },
  {
    icon: ShieldCheck,
    title: "Preauthorization of selected agents",
    body: "Broad-spectrum and reserve agents require approval, or a documented indication, before or soon after they are started.",
  },
  {
    icon: FileText,
    title: "Facility-specific guidelines",
    body: "Local treatment guidance for common syndromes, written against the institution's own resistance patterns rather than national averages alone.",
  },
  {
    icon: FlaskConical,
    title: "Antibiograms that inform empiric choice",
    body: "Cumulative susceptibility data for the facility, kept current and used when choosing therapy before cultures return.",
  },
  {
    icon: Timer,
    title: "Timely review and de-escalation",
    body: "Reassessing therapy once cultures and the clinical course are known, then narrowing, stopping, or switching from intravenous to oral.",
  },
  {
    icon: Stethoscope,
    title: "Measurement",
    body: "Tracking antibiotic use, for example days of therapy, and the outcomes of interventions, and reporting them back to clinicians.",
  },
];

export default function StewardshipPage() {
  return (
    <SiteLayout
      title="Why antimicrobial stewardship matters | ARIbots"
      description="The burden of antimicrobial resistance in published numbers, where prescribing goes wrong, what stewardship programmes do, and how Ari AMR supports that work."
    >
      <PageHero
        kicker="Why stewardship"
        title={<>Resistance is a prescribing problem as much as a microbiology one.</>}
        lede="Every antibiotic course shapes the resistance the next patient meets. Here is the problem in published numbers, and the practices that are known to help."
        actions={
          <>
            <ButtonLink href="/products/ari-amr" arrow testId="link-stewardship-amr">
              See Ari AMR
            </ButtonLink>
            <ButtonLink href="/science" variant="secondary" testId="link-stewardship-science-hero">
              Our scientific approach
            </ButtonLink>
          </>
        }
        aside={<HeroFigure />}
        meta={["Sources: Lancet, JAMA, CID, CDC", "5 peer-reviewed and public references"]}
      />
      <PhotoBand photos={[{ name: "scientist-screen", alt: "A scientist analysing laboratory data on a computer screen", label: "Microbiology" }, { name: "clinical-pharmacist", alt: "A clinical pharmacist working at a hospital pharmacy computer", label: "Prescribing" }]} />

      <Section id="burden" tone="tint">
        <SectionHeader
          index="01"
          kicker="The burden"
          title="Antimicrobial resistance is already a leading cause of death."
          lede="The most complete global estimates come from the Global Research on Antimicrobial Resistance collaboration, published in The Lancet. National surveillance tells the same story in the United States."
        />
        <StatRow
          stats={[
            { value: 4.95, decimals: 2, suffix: "M", label: "Deaths associated with bacterial antimicrobial resistance worldwide in 2019.", cite: 1 },
            { value: 1.27, decimals: 2, suffix: "M", label: "Of those, deaths directly attributable to resistance, against a counterfactual of susceptible infections.", cite: 1 },
            { value: 929, suffix: "K", label: "Attributable deaths caused by just six pathogens, led by E. coli, S. aureus and K. pneumoniae.", cite: 1 },
            { value: 35, suffix: "K+", label: "Deaths a year in the US from more than 2.8 million antimicrobial-resistant infections.", cite: 3 },
          ]}
        />
      </Section>

      <BlendBand
        id="microbiology"
        photo={{ name: "petri-dish", alt: "A gloved hand holding a petri dish with bacterial growth" }}
        kicker="Microbiology"
        title="Resistance is measured one culture at a time."
        body="Every antibiogram is built from individual isolates tested in a local laboratory. Stewardship turns that local picture into prescribing that holds up for the next patient."
        action={<TextLink href="/science" testId="link-stewardship-blend-science">How Ari uses the evidence</TextLink>}
      />

      <Section id="trajectory">
        <Split
          index="02"
          kicker="The trajectory"
          title="Without change, the attributable toll is forecast to rise by 2050."
          body={
            <>
              <p>
                The 2024 update estimated 1.14 million attributable deaths in 2021 and forecast 1.91 million in 2050, with 8.22 million associated deaths
                <Cite n={2} />. Under a scenario of better care for severe infections and better access to appropriate antibiotics, the same analysis estimated 92 million deaths could be averted between 2025 and 2050
                <Cite n={2} />.
              </p>
            </>
          }
          visual={
            <BarCompare
              unit="M"
              bars={[
                { label: "2019, attributable deaths", value: 1.27 },
                { label: "2021, attributable deaths", value: 1.14 },
                { label: "2050, forecast attributable deaths", value: 1.91, highlight: true },
              ]}
              caption={
                <>
                  Millions of deaths attributable to bacterial AMR worldwide. 2019 from reference [1]; 2021 and the 2050 reference forecast from reference [2]. The two studies use different
                  pathogen sets and methods, and forecasts carry wide uncertainty intervals.
                </>
              }
            />
          }
        />
      </Section>

      <Section id="prescribing" tone="tint">
        <Split
          reverse
          index="03"
          kicker="Where prescribing goes wrong"
          title="Roughly three in ten outpatient antibiotic prescriptions are likely unnecessary."
          body={
            <p>
              A national study of US ambulatory visits estimated 506 antibiotic prescriptions per 1,000 people each year, of which only 353 were likely appropriate
              <Cite n={4} />. Acute respiratory conditions drove much of the gap: 221 prescriptions per 1,000 people, against an estimated 111 that were appropriate
              <Cite n={4} />.
            </p>
          }
          points={[
            "Unnecessary courses add side effects and C. difficile risk without benefit to the patient.",
            "Broad empiric therapy that is never reviewed becomes the default course.",
            "Every avoidable exposure adds selection pressure for resistance.",
          ]}
          visual={
            <BarCompare
              unit=" / 1,000"
              bars={[
                { label: "Prescriptions written per year", value: 506, highlight: true },
                { label: "Estimated appropriate", value: 353 },
              ]}
              caption={<>Oral antibiotic prescriptions per 1,000 US population per year, ambulatory care, 2010-2011. Reference [4].</>}
            />
          }
        />
      </Section>

      <BlendBand
        side="left"
        photo={{ name: "clinical-pharmacist", alt: "A clinical pharmacist working at a hospital pharmacy computer" }}
        kicker="At the order"
        title="Stewardship works best when the evidence is in front of the prescriber."
        body="Programme guidance becomes practice at the moment of the order. That is where Ari AMR puts the antibiogram, the guideline and the review clock."
        action={<TextLink href="/products/ari-amr" testId="link-stewardship-blend-amr">Explore Ari AMR</TextLink>}
      />

      <Section id="programmes">
        <SectionHeader
          index="04"
          kicker="What stewardship programmes do"
          title="The interventions are well described. The hard part is doing them every day."
          lede={
            <>
              IDSA and SHEA guidelines set out how hospitals should build a stewardship programme
              <Cite n={5} />. These are the core practices, summarised in general terms.
            </>
          }
        />
        <CardGrid items={INTERVENTIONS} />
      </Section>

      <Section id="ari-amr" tone="tint">
        <SectionHeader
          index="05"
          kicker="How Ari AMR helps"
          title="Turning the 48 to 72 hour review into a booked decision."
          lede="Ari AMR is built around the moments stewardship programmes care about: the empiric choice and the review that follows it."
          action={
            <ButtonLink href="/products/ari-amr" variant="secondary" arrow testId="link-stewardship-product">
              Explore Ari AMR
            </ButtonLink>
          }
        />
        <Steps
          steps={[
            {
              meta: "Empiric choice",
              title: "Ranked regimens against a named differential",
              body: "Each regimen states the expected coverage of the differential organism by organism, with renal dose adjustment and allergy cross-reactivity assessed. The narrowest adequate regimen is ranked first.",
            },
            {
              meta: "Local data",
              title: "Antibiograms labelled with their source",
              body: "Susceptibility figures carry their region, data source and the month they were last updated, and facility data is labelled as such.",
            },
            {
              meta: "Review",
              title: "The 48 to 72 hour checkpoint, scheduled at the start",
              body: "Cultures, susceptibilities and response go in; one recorded decision comes out: stop, narrow, escalate or switch to oral, with a stop date attached.",
            },
            {
              meta: "Measurement",
              title: "Days of therapy and broad-spectrum share",
              body: "Days of therapy per agent, the share on broad and reserve agents with the raw count shown, overdue reviews, and courses eligible for an oral switch.",
            },
          ]}
        />
      </Section>

      <Section id="references">
        <References items={REFS} />
      </Section>

      <CtaBand
        title="Bring stewardship into the daily workflow"
        body="See how Ari AMR handles empiric choice, local antibiograms and the 48 to 72 hour review, using syndromes your service sees every week."
        primary={{ label: "Request a demo", href: "/request-demo", testId: "link-stewardship-demo" }}
        secondary={{ label: "Our scientific approach", href: "/science", testId: "link-stewardship-science" }}
      />
    </SiteLayout>
  );
}
