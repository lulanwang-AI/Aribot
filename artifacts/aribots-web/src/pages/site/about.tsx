import { Cpu, Lightbulb, Users } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import {
  ButtonLink,
  CardGrid,
  CtaBand,
  PageHero,
  Section,
  SectionHeader,
  Statement,
  PhotoBand,
  BlendBand,
} from "@/components/site/system";
import { FaqAccordion, TeamGrid } from "@/components/site/visuals/about";

const VISION = [
  {
    icon: Lightbulb,
    meta: "Our story",
    title: "Started in an infectious disease practice",
    body: "Our CEO, Dr. Chet Chea (Anucheat Chea, MD), is a board-certified Infectious Disease specialist in Kentfield, CA with 21 years of clinical experience treating HIV/AIDS, sepsis, antimicrobial resistance, and complex infections. A graduate of Ross University School of Medicine, Dr. Chea believes that integrating modern AI technology is essential to advancing medical science, enhancing patient care, and empowering clinicians in the pursuit of better outcomes.",
  },
  {
    icon: Users,
    meta: "Our people",
    title: "Clinicians and engineers in one team",
    body: "Our multidisciplinary team of clinicians, engineers, and advisors works on the gap between technology and medicine. Physicians and a clinical pharmacist review what Ari says in their own fields.",
  },
  {
    icon: Cpu,
    meta: "Our technology",
    title: "Built for clinical data from the start",
    body: "Ari runs on Anthropic's Claude behind a PHI guard, with server-side access control and an audit trail that never stores question text. The whitepaper and security pages describe the architecture in detail.",
  },
];

export default function AboutPage() {
  return (
    <SiteLayout
      title="About | ARIbots"
      description="ARIbots is built by physicians for physicians: our vision, the team behind Ari, and answers to the questions clinicians ask us most."
    >
      <PageHero
        kicker="About ARIbots"
        title="Built by physicians, for physicians."
        lede="Ari started as a clinical question tool for an infectious disease practice. It grew into a platform because the questions never stop at the answer: they continue into the prescription, the record and the next encounter."
        actions={
          <>
            <ButtonLink href="/request-demo" arrow testId="link-about-demo">Talk to the team</ButtonLink>
            <ButtonLink href="/whitepaper" variant="secondary" testId="link-about-whitepaper">Read the whitepaper</ButtonLink>
          </>
        }
      />
      <PhotoBand photos={[{ name: "lab-scientists", alt: "Two scientists in a laboratory reviewing results on a tablet", label: "Research" }]} />

      <Section id="vision" tone="paper">
        <SectionHeader index="01" kicker="Vision" title="Why we build Ari" lede="Three things shape the platform: where it came from, who builds it, and how it is engineered." />
        <CardGrid items={VISION} />
      </Section>

      <Section id="principle" tone="deep" photo={{ name: "care-team", alt: "Three clinicians discussing a case around a tablet", blend: "center" }}>
        <Statement attribution="How we work">
          Ari organises context and surfaces evidence. The clinician decides.
        </Statement>
      </Section>

      <Section id="team" tone="tint">
        <SectionHeader
          index="02"
          kicker="Team"
          title="The people behind Ari"
          lede="Clinicians, engineers and operators who understand that better care depends on better connective tissue."
        />
        <TeamGrid />
      </Section>

      <BlendBand
        id="together"
        photo={{ name: "team-tablets", alt: "A medical team reviewing patient information on tablets around a table" }}
        kicker="Around the case"
        title="Answers a whole team can check together."
        body="Every Ari answer shows the sources it drew on, so the conversation around a case starts from shared evidence."
      />

      <Section id="faq" tone="paper" width="narrow">
        <SectionHeader index="03" kicker="Questions" title="What clinicians ask us most" />
        <FaqAccordion />
      </Section>

      <CtaBand
        title="Still have a question?"
        body="Clinicians, pharmacy leaders and compliance teams all ask different things. Send us yours."
        primary={{ label: "Request a demo", href: "/request-demo", testId: "link-about-cta-demo" }}
        secondary={{ label: "Security and compliance", href: "/security", testId: "link-about-cta-security" }}
      />
    </SiteLayout>
  );
}
