import { CONNECTORS } from "@connectors/catalog";
import { LogoTile } from "./logo-tile";
import { Reveal, Section, SectionHeader, TextLink } from "@/components/site/system";

/** Systems shown on the home page strip, in this order. */
const FEATURED = ["epic", "oracle-health", "meditech", "athenahealth", "eclinicalworks", "nextgen", "redox", "health-gorilla", "quest", "microsoft-teams", "dynamed", "fhir-server"];

export function IntegrationStrip() {
  const items = FEATURED.map((id) => CONNECTORS.find((c) => c.id === id)).filter((c): c is (typeof CONNECTORS)[number] => !!c);
  return (
    <Section id="integrations">
      <SectionHeader
        kicker="Integrations"
        title="Connects to the systems you already run."
        lede="EHRs, health data networks, labs and clinical tools connect through SMART on FHIR, APIs, webhooks and MCP. Identifiers are removed before Ari sees the data."
        action={<TextLink href="/integrations" testId="link-home-integrations">See all {CONNECTORS.length} integrations</TextLink>}
      />
      <Reveal className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {items.map((c) => (
          <div key={c.id} className="flex items-center gap-3 rounded-xl border border-[#dbe5e1] bg-white px-3 py-3" data-testid={`strip-integration-${c.id}`}>
            <LogoTile connector={c} size={36} />
            <span className="min-w-0 truncate text-[14px] font-medium text-[#0c2230]">{c.name}</span>
          </div>
        ))}
      </Reveal>
      <p className="mt-5 text-[12px] text-[#5b707a]">Names are trademarks of their respective owners. Listing does not imply endorsement.</p>
    </Section>
  );
}
