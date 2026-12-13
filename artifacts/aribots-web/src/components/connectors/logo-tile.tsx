import { useState } from "react";
import type { ConnectorDef } from "@connectors/catalog";

const BASE = import.meta.env.BASE_URL;

export function logoSrc(c: Pick<ConnectorDef, "logo">): string | null {
  return c.logo ? `${BASE}images/integrations/${c.logo}` : null;
}

/**
 * A vendor's logo, or a neutral monogram when no logo file exists or it fails
 * to load. "badge" is a compact box for lists and dialogs; "wordmark" lets a
 * wide logo use the full width it is given.
 */
export function LogoTile({
  connector,
  size = 44,
  tone = "light",
  variant = "badge",
  className = "",
}: {
  connector: Pick<ConnectorDef, "name" | "monogram" | "logo">;
  size?: number;
  tone?: "light" | "dark";
  variant?: "badge" | "wordmark";
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = logoSrc(connector);
  if (src && !failed) {
    if (variant === "wordmark") {
      return (
        <img
          src={src}
          alt={`${connector.name} logo`}
          loading="lazy"
          onError={() => setFailed(true)}
          className={`block max-w-full object-contain ${className}`}
          style={{ height: size, maxWidth: `min(100%, ${size * 5}px)` }}
        />
      );
    }
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#dbe5e1] bg-white px-2 ${className}`}
        style={{ width: size * 2.4, height: size }}
      >
        <img src={src} alt={`${connector.name} logo`} loading="lazy" onError={() => setFailed(true)} className="max-h-[62%] max-w-full object-contain" />
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 select-none items-center justify-center rounded-xl font-display font-medium tracking-[-0.02em] ${
        tone === "dark" ? "border border-white/15 bg-white/[0.06] text-[#7dd3c8]" : "border border-[#dbe5e1] bg-gradient-to-br from-white to-[#e2f1ed] text-[#0b5d57]"
      } ${className}`}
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
