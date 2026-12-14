import { Link } from "wouter";
import { CONNECTORS } from "@connectors/catalog";
import { LogoTile } from "./logo-tile";
import { Reveal, TextLink } from "@/components/site/system";

/** Systems shown on the home page logo bar, in this order. */
const FEATURED = ["epic", "oracle-health", "meditech", "athenahealth", "eclinicalworks", "nextgen", "redox", "health-gorilla", "quest", "microsoft-teams", "dynamed", "fhir-server"];

/**
 * Compact logo bar that sits directly under the home page hero: the systems
 * Ari connects to, visible without scrolling past the first photograph.
 */
export function IntegrationStrip() {
  const items = FEATURED.map((id) => CONNECTORS.find((c) => c.id === id)).filter((c): c is (typeof CONNECTORS)[number] => !!c);
  return (
    <section id="integrations" className="relative bg-[#fafbf9] pb-10 md:-mt-8 md:pb-12" data-testid="section-home-integrations">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#5b707a]">
            Connects to the systems you already run
          </p>
          <TextLink href="/integrations" testId="link-home-integrations">See all {CONNECTORS.length} integrations</TextLink>
        </div>
        <Reveal className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 lg:grid-cols-6">
          {items.map((c) => (
            <Link
              key={c.id}
              href="/integrations"
              title={c.name}
              className="flex h-16 items-center justify-center rounded-xl border border-[#dbe5e1] bg-white px-3 transition-colors hover:border-[#0f766e]/40 sm:h-[72px] sm:px-4"
              data-testid={`strip-integration-${c.id}`}
            >
              <LogoTile connector={c} variant="wordmark" size={26} />
            </Link>
          ))}
        </Reveal>
        <p className="mt-3 text-[12px] leading-relaxed text-[#5b707a]">
          EHRs, health data networks, labs and clinical tools connect through SMART on FHIR, APIs, webhooks and MCP. Names and logos are trademarks of their respective owners. Listing does not imply endorsement.
        </p>
      </div>
    </section>
  );
}
