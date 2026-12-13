// Shared between the API server and the web app (aliased as @connectors).
// Pure data types only: no Node imports.

export type ConnectorCategory = "ehr" | "network" | "lab" | "communication" | "surveillance" | "reference" | "custom";

export type MethodKind =
  /** SMART on FHIR standalone launch: OAuth2 authorization code with PKCE, signed in as the clinician. */
  | "smart_launch"
  /** SMART Backend Services: client_credentials with a signed JWT assertion, for system-level access. */
  | "smart_backend"
  /** A FHIR endpoint with a bearer token issued elsewhere, or an open sandbox. */
  | "fhir_token"
  /** A vendor REST or GraphQL API authenticated with an API key. */
  | "api_key"
  /** A vendor API using OAuth2 client credentials (client id and secret). */
  | "client_credentials"
  /** A remote Model Context Protocol server, optionally with a bearer token. */
  | "mcp";

export interface FieldSpec {
  key: string;
  label: string;
  type: "text" | "url" | "password" | "textarea";
  required?: boolean;
  /** Stored encrypted and never returned to the browser. */
  secret?: boolean;
  placeholder?: string;
  help?: string;
  default?: string;
}

export interface ConnectMethod {
  kind: MethodKind;
  label: string;
  summary: string;
  fields: FieldSpec[];
  /**
   * For api_key and client_credentials: where the API lives, how the key or
   * token is sent, and which harmless request proves the credentials work.
   */
  api?: {
    baseUrl: string;
    header?: string;
    prefix?: string;
    extraHeaders?: Record<string, string>;
    tokenUrl?: string;
    scope?: string;
    test: { method: "GET" | "POST"; path: string; body?: string };
  };
}

export type AccessLevel = "self_serve" | "registration" | "partner";

export interface ConnectorDef {
  id: string;
  name: string;
  vendor: string;
  category: ConnectorCategory;
  summary: string;
  website: string;
  developerPortal?: string;
  /** Monogram for the logo tile, used until an authorized logo file is supplied. */
  monogram: string;
  /** Optional logo file under /images/integrations. Only add one with the vendor's written permission. */
  logo?: string;
  interfaces: {
    fhir?: string;
    api?: string;
    webhooks?: string;
    mcp?: string;
    hl7v2?: boolean;
  };
  access: AccessLevel;
  accessNote: string;
  /** Empty when the system is reached through the EHR or an interface engine rather than directly. */
  methods: ConnectMethod[];
  /** Owner of the trademark, for the attribution line. */
  trademarkOwner: string;
  sources: string[];
}

export const CATEGORY_LABELS: Record<ConnectorCategory, string> = {
  ehr: "Electronic health records",
  network: "Interoperability networks",
  lab: "Laboratory",
  communication: "Clinical communication",
  surveillance: "Infection prevention & stewardship",
  reference: "Clinical reference",
  custom: "Bring your own",
};

export const ACCESS_LABELS: Record<AccessLevel, string> = {
  self_serve: "Self-serve developer access",
  registration: "Needs your organization's app registration",
  partner: "Vendor partnership required",
};

export const METHOD_LABELS: Record<MethodKind, string> = {
  smart_launch: "SMART on FHIR sign-in",
  smart_backend: "SMART Backend Services",
  fhir_token: "FHIR endpoint and token",
  api_key: "API key",
  client_credentials: "OAuth client credentials",
  mcp: "MCP server",
};
