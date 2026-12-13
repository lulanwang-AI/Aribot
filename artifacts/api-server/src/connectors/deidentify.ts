/**
 * De-identification for FHIR data that leaves through the MCP gateway.
 *
 * Ari's standing rule is that names, record numbers, dates of birth and
 * contact details never reach the model. FHIR resources carry all four, so
 * every resource is rewritten before a tool result is returned:
 *  - direct identifiers are dropped (identifier, name, telecom, address,
 *    photo, contact, narrative text, free-text notes)
 *  - birthDate becomes an age in years, with 90 and over collapsed to "90+"
 *  - display strings on references to people are removed; the opaque
 *    reference id stays so the model can ask follow-up questions
 *  - any remaining string is scrubbed for phone numbers, SSNs, MRNs,
 *    e-mail addresses and street addresses.
 * Clinical dates, codes, values and units are kept: they are what makes the
 * data useful, and they are not among the identifiers the guard covers.
 */
const DROP_KEYS = new Set([
  "identifier",
  "name",
  "telecom",
  "address",
  "photo",
  "contact",
  "text",
  "note",
  "communication",
  "link",
  "generalPractitioner",
  "managingOrganization",
  "maritalStatus",
  "patientInstruction",
  // Typed values that are identifiers wherever they appear, including inside extensions.
  "valueHumanName",
  "valueAddress",
  "valueContactPoint",
  "valueIdentifier",
]);

/** Extensions that carry identifying facts about a person. */
const IDENTIFYING_EXTENSION = /mothersMaidenName|birthPlace|birthTime|nationality|citizenship|patient-.*name|address|contact/i;

const PERSON_REF = /^(Patient|Practitioner|PractitionerRole|RelatedPerson|Person)\//;

const SCRUB: RegExp[] = [
  /\b\d{3}[-\s]\d{2}[-\s]\d{4}\b/g,
  /\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g,
  /\bMRN[:#\s]+\w{4,}\b/gi,
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
  /\b\d{1,6}\s+[A-Z][a-zA-Z]{2,}(?:\s+[A-Z][a-zA-Z]+)*\s+(?:St|Street|Ave|Avenue|Rd|Road|Blvd|Boulevard|Ln|Lane|Dr|Drive|Way|Ct|Court|Pl|Place)\b/g,
  /\b(?:Mr|Mrs|Ms|Miss|Mx)\.?\s+[A-Z][a-z]{2,}\b/g,
];

function scrub(value: string): string {
  let out = value;
  for (const re of SCRUB) out = out.replace(re, "[redacted]");
  return out;
}

function ageFrom(birthDate: string): string | undefined {
  const born = new Date(birthDate);
  if (Number.isNaN(born.getTime())) return undefined;
  const now = new Date();
  let age = now.getUTCFullYear() - born.getUTCFullYear();
  const m = now.getUTCMonth() - born.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < born.getUTCDate())) age -= 1;
  return age >= 90 ? "90+" : String(Math.max(0, age));
}

function walk(node: unknown, parentKey?: string): unknown {
  if (typeof node === "string") return scrub(node);
  if (Array.isArray(node)) return node.map((n) => walk(n, parentKey));
  if (!node || typeof node !== "object") return node;
  const obj = node as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  const isPersonRef = typeof obj.reference === "string" && PERSON_REF.test(obj.reference);
  for (const [key, value] of Object.entries(obj)) {
    if (DROP_KEYS.has(key)) continue;
    if ((key === "extension" || key === "modifierExtension") && Array.isArray(value)) {
      out[key] = value
        .filter((e: any) => !(typeof e?.url === "string" && IDENTIFYING_EXTENSION.test(e.url)))
        .map((e) => walk(e, key));
      continue;
    }
    if (key === "display" && isPersonRef) continue;
    if (key === "birthDate" && typeof value === "string") {
      const age = ageFrom(value);
      if (age) out.ageYears = age;
      continue;
    }
    if (key === "deceasedDateTime") {
      out.deceased = true;
      continue;
    }
    out[key] = walk(value, key);
  }
  return out;
}

export function deidentifyFhir(resource: unknown): unknown {
  const r = resource as Record<string, unknown> | null;
  if (r && r.resourceType === "Bundle" && Array.isArray(r.entry)) {
    return {
      resourceType: "Bundle",
      type: r.type,
      total: r.total,
      entry: (r.entry as any[]).map((e) => ({ resource: walk(e?.resource) })),
    };
  }
  return walk(resource);
}
