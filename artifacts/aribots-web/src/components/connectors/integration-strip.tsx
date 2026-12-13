import { Link } from "wouter";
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
          <Link
            key={c.id}
            href="/integrations"
            title={c.name}
            className="flex h-24 items-center justify-center rounded-xl border border-[#dbe5e1] bg-white px-5 transition-colors hover:border-[#0f766e]/40"
            data-testid={`strip-integration-${c.id}`}
          >
            <LogoTile connector={c} variant="wordmark" size={34} />
          </Link>
        ))}
      </Reveal>
      <p className="mt-5 text-[12px] text-[#5b707a]">Names and logos are trademarks of their respective owners. Listing does not imply endorsement.</p>
    </Section>
  );
}
