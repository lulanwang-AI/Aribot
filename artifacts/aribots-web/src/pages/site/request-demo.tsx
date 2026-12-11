import { Mail, Phone } from "lucide-react";
import { CONTACT_EMAIL, CONTACT_PHONE, SiteLayout } from "@/components/site/SiteLayout";
import {
  Kicker,
  PageHero,
  Reveal,
  Section,
  Steps,
  PhotoBand,
} from "@/components/site/system";
import { DemoForm } from "@/components/site/visuals/demo-form";

const CALL_STEPS = [
  {
    title: "We read what you send",
    body: "A clinician on our team reviews your role and service before the call, so the walkthrough starts from your work rather than a script.",
  },
  {
    title: "A walkthrough on your kind of cases",
    body: "We show the workspace that fits: ARIbots AI for clinical questions, Ari AMR for stewardship, Ari EMR for the record. Bring a question you answered last week and we will run it.",
  },
  {
    title: "Security and integration, plainly",
    body: "Your security or IT colleagues are welcome. We cover how identifiers are kept from the model, how access is logged, and what connecting to your systems involves.",
  },
  {
    title: "A scope you agree to",
    body: "If it fits, we agree a pilot scope and timeline with you. If it does not, we say so.",
  },
];

export default function RequestDemoPage() {
  return (
    <SiteLayout
      title="Request a demo | ARIbots"
      description="Request a walkthrough of ARIbots AI, Ari AMR or Ari EMR with a clinician on our team. Verified physicians and medical students welcome."
    >
      <PageHero
        kicker="Request a demo"
        title="See Ari on your own workflows."
        lede="Tell us who you are and what your service handles. A clinician on our team will walk you through the workspace that fits, using your kinds of questions, antibiograms and chart work."
        meta={["About 30 minutes", "Led by a clinician", "Reply within 1 to 2 business days"]}
      />
      <PhotoBand photos={[{ name: "case-conference", alt: "A clinician presenting on a tablet to colleagues in a conference room", label: "Bring your team" }]} />

      <Section id="request" tone="tint">
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div>
            <Reveal>
              <Kicker index="01">What happens on the call</Kicker>
              <h2 className="mt-4 font-display text-[2rem] font-medium leading-[1.12] tracking-[-0.02em] text-[#0c2230] md:text-[2.4rem]">
                A conversation with a clinician, not a sales script.
              </h2>
            </Reveal>
            <Steps steps={CALL_STEPS} />
            <Reveal delay={0.2}>
              <div className="mt-12 rounded-2xl border border-[#dbe5e1] bg-white p-6">
                <Kicker>Prefer to write or call?</Kicker>
                <ul className="mt-4 space-y-3 text-[15px] text-[#0c2230]">
                  <li className="flex items-center gap-3">
                    <Mail className="h-4 w-4 text-[#0f766e]" />
                    <a href={`mailto:${CONTACT_EMAIL}`} className="hover:text-[#0f766e]" data-testid="link-demo-email">
                      {CONTACT_EMAIL}
                    </a>
                  </li>
                  <li className="flex items-center gap-3">
                    <Phone className="h-4 w-4 text-[#0f766e]" />
                    <a href={CONTACT_PHONE.href} className="hover:text-[#0f766e]" data-testid="link-demo-phone">
                      {CONTACT_PHONE.display}
                    </a>
                  </li>
                </ul>
              </div>
            </Reveal>
          </div>
          <Reveal delay={0.1} y={32}>
            <div className="lg:sticky lg:top-24">
              <DemoForm />
            </div>
          </Reveal>
        </div>
      </Section>
    </SiteLayout>
  );
}
