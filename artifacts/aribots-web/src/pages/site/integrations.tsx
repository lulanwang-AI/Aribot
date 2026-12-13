import { KeyRound, Lock, ShieldCheck, Webhook } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import { ButtonLink, CardGrid, CtaBand, PageHero, Section, SectionHeader, Stagger, Steps } from "@/components/site/system";
import { LogoTile, interfaceChips } from "@/components/connectors/logo-tile";
import { CATEGORY_LABELS, CONNECTORS, type ConnectorCategory, type ConnectorDef } from "@connectors/catalog";

const CATEGORY_ORDER: ConnectorCategory[] = ["ehr", "network", "lab", "surveillance", "communication", "reference", "custom"];

const CATEGORY_BLURBS: Record<ConnectorCategory, string> = {
  ehr: "Read-only access to the record through SMART on FHIR, signed in with your own EHR account or a backend service your organization registers.",
  network: "Networks and integration platforms that already reach many EHRs, so one connection covers more of your sites.",
  lab: "Results from reference laboratories, either through their own APIs or as they arrive in your EHR.",
  surveillance: "Infection prevention and stewardship systems. Their data reaches Ari through the EHR they read from.",
  communication: "The tools your teams already use to talk, so Ari can work where the conversation happens.",
  reference: "Clinical reference content that Ari can cite next to its answer.",
  custom: "Anything that speaks a standard: any FHIR R4 server, or any remote MCP server your team runs.",
};

const STEPS = [
  { title: "Choose the system", body: "Open Connections inside ARIbots and pick the application your organization uses." },
  { title: "Bring your organization's access", body: "Sign in with your EHR account, or enter the client ID, key or server address your IT team issued. Nothing is shared without your consent." },
  { title: "ARIbots verifies it", body: "The connection is tested before it is saved, and credentials are encrypted at rest. You can test, pause or disconnect it at any time." },
  { title: "Ari uses it while it answers", body: "When Ari needs context it queries the connected system read-only. Patient identifiers are removed before anything reaches the model." },
];

const SAFEGUARDS = [
  { icon: ShieldCheck, title: "De-identified before the model", body: "EHR data passes through an ARIbots gateway that strips names, record numbers, birth dates, addresses and contact details, and refuses searches by name or identifier." },
  { icon: KeyRound, title: "Your credentials, encrypted", body: "Tokens and keys are sealed with AES-256-GCM, refreshed automatically when they expire, and deleted the moment you disconnect." },
  { icon: Lock, title: "Read-only and logged", body: "Connections request read scopes only. Every call is logged with what happened and when, never with clinical content." },
  { icon: Webhook, title: "Events, verified", body: "Systems that push events get a signed webhook endpoint. Requests without a valid signature or secret are rejected." },
];

function readiness(c: ConnectorDef): string {
  if (c.methods.length === 0) return "Through your EHR";
  if (c.access === "self_serve") return "Ready to connect";
  if (c.access === "registration") return "Ready with app registration";
  return "Ready with partner access";
}

function ConnectorTile({ c }: { c: ConnectorDef }) {
  const ready = c.methods.length > 0;
  return (
    <div className="flex h-full flex-col gap-3 rounded-2xl border border-[#dbe5e1] bg-white p-5" data-testid={`tile-integration-${c.id}`}>
      <div className="flex h-24 items-center justify-center rounded-xl bg-[#f7faf9] px-5">
        <LogoTile connector={c} variant="wordmark" size={40} />
      </div>
      <div className="min-w-0">
        <p className="truncate text-[16px] font-semibold text-[#0c2230]">{c.name}</p>
        <p className="truncate text-[13px] text-[#5b707a]">{c.vendor}</p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {interfaceChips(c).map((chip) => (
          <span key={chip} className="rounded-full bg-[#f0f5f3] px-2.5 py-0.5 font-mono text-[11px] text-[#0f766e]">{chip}</span>
        ))}
      </div>
      <p className={`mt-auto inline-flex items-center gap-1.5 text-[13px] font-medium ${ready ? "text-[#0f766e]" : "text-[#5b707a]"}`}>
        <span className={`h-1.5 w-1.5 rounded-full ${ready ? "bg-[#14b8a6]" : "bg-[#9fb3bb]"}`} />
        {readiness(c)}
      </p>
    </div>
  );
}

const HERO_LOGOS = ["epic", "oracle-health", "meditech", "athenahealth", "redox", "quest", "labcorp", "microsoft-teams", "dynamed"];

function HeroLogoWall() {
  const items = HERO_LOGOS.map((id) => CONNECTORS.find((c) => c.id === id)).filter((c): c is ConnectorDef => !!c);
  return (
    <div className="grid grid-cols-3 gap-3" data-testid="hero-logo-wall">
      {items.map((c) => (
        <a key={c.id} href={`#category-${c.category}`} title={c.name} className="flex h-20 items-center justify-center rounded-xl border border-[#dbe5e1] bg-white px-4 shadow-[0_8px_24px_-18px_rgba(12,34,48,.35)]">
          <LogoTile connector={c} variant="wordmark" size={30} />
        </a>
      ))}
    </div>
  );
}

export default function IntegrationsPage() {
  const grouped = CATEGORY_ORDER.map((cat) => ({ cat, items: CONNECTORS.filter((c) => c.category === cat) })).filter((g) => g.items.length);
  const ready = CONNECTORS.filter((c) => c.methods.length > 0).length;
  return (
    <SiteLayout
      title="Integrations | ARIbots"
      description="The EHRs, health data networks, labs and clinical tools ARIbots connects to through SMART on FHIR, APIs, webhooks and MCP, with patient identifiers removed before Ari sees the data."
    >
      <PageHero
        kicker="Integrations"
        title="Ari works with the systems your hospital already runs."
        lede="Connect EHRs, health data networks, labs and clinical tools with the access your organization already has. Ari reads from them while it answers, and identifiers are removed before anything reaches the model."
        aside={<HeroLogoWall />}
        meta={[`${CONNECTORS.length} applications and standards`, `${ready} connect directly`, "SMART on FHIR · REST · Webhooks · MCP"]}
        actions={
          <>
            <ButtonLink href="/sign-in" variant="primary" arrow testId="link-integrations-connect">Open Connections</ButtonLink>
            <ButtonLink href="/request-demo" variant="secondary" testId="link-integrations-demo">Talk to us about yours</ButtonLink>
          </>
        }
      />

      <Section id="directory" tone="tint">
        <SectionHeader kicker="Directory" title="Every system Ari can reach." lede="Each listing shows how the connection works and what your organization needs before it can be made." />
        <div className="mt-12 space-y-14">
          {grouped.map((g) => (
            <div key={g.cat} id={`category-${g.cat}`} className="grid gap-6 lg:grid-cols-[15rem_1fr]">
              <div>
                <h3 className="font-display text-[1.5rem] font-medium leading-tight text-[#0c2230]">{CATEGORY_LABELS[g.cat]}</h3>
                <p className="mt-2 text-[14px] leading-relaxed text-[#3d5561]">{CATEGORY_BLURBS[g.cat]}</p>
              </div>
              <Stagger className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {g.items.map((c) => <ConnectorTile key={c.id} c={c} />)}
              </Stagger>
            </div>
          ))}
        </div>
      </Section>

      <Section id="how" tone="paper">
        <SectionHeader kicker="How connecting works" title="Four steps, and you stay in control." lede="Connections belong to the person who makes them. Each one can be tested, paused for Ari, or removed from the Connections page." />
        <div className="mt-12"><Steps steps={STEPS} /></div>
      </Section>

      <Section id="safeguards" tone="tint">
        <SectionHeader kicker="Safeguards" title="Built for clinical data from the first request." />
        <div className="mt-12"><CardGrid items={SAFEGUARDS} columns={4} /></div>
      </Section>

      <Section id="trademarks" tone="paper" className="!py-10">
        <p className="max-w-4xl text-[13px] leading-relaxed text-[#5b707a]" data-testid="text-trademark-notice">
          Product names and logos are trademarks of their respective owners. Listing an application describes how ARIbots can connect to it with the access your organization holds. It does not imply endorsement, certification or partnership by the vendor.
          Some EHRs require your organization to register the ARIbots app, or to approve it in their marketplace, before a connection can be made.
        </p>
      </Section>

      <CtaBand
        title="Need a system that is not listed?"
        body="Any FHIR R4 server or remote MCP server connects today. For anything else, tell us what you run and we will scope the connector."
        primary={{ label: "Request a demo", href: "/request-demo" }}
        secondary={{ label: "Read about security", href: "/security" }}
      />
    </SiteLayout>
  );
}
