import type { ConnectorDef } from "@connectors/catalog";

/**
 * The tile that stands in for a vendor's logo. A logo file is shown only when
 * the catalog entry names one, which should happen only with the vendor's
 * written permission; otherwise a neutral monogram is used, so the page never
 * implies an endorsement it does not have.
 */
export function LogoTile({ connector, size = 44, tone = "light" }: { connector: Pick<ConnectorDef, "name" | "monogram" | "logo">; size?: number; tone?: "light" | "dark" }) {
  if (connector.logo) {
    return (
      <span
        className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#dbe5e1] bg-white"
        style={{ width: size, height: size }}
      >
        <img src={`${import.meta.env.BASE_URL}images/integrations/${connector.logo}`} alt={`${connector.name} logo`} className="h-[70%] w-[70%] object-contain" />
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-xl font-display font-medium tracking-[-0.02em] ${
        tone === "dark" ? "border border-white/15 bg-white/[0.06] text-[#7dd3c8]" : "border border-[#dbe5e1] bg-gradient-to-br from-white to-[#e2f1ed] text-[#0b5d57]"
      }`}
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {connector.monogram}
    </span>
  );
}

export function interfaceChips(c: Pick<ConnectorDef, "interfaces">): string[] {
  const chips: string[] = [];
  if (c.interfaces.fhir) chips.push(/SMART/i.test(c.interfaces.fhir) ? "FHIR R4 · SMART" : "FHIR");
  if (c.interfaces.api) chips.push("REST API");
  if (c.interfaces.webhooks) chips.push("Events");
  if (c.interfaces.hl7v2) chips.push("HL7v2");
  if (c.interfaces.mcp) chips.push("MCP");
  return chips;
}
