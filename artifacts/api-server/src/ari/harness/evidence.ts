// Tracks what the tools actually returned in a turn, and checks the model's
// references against it. A reference whose identifier never appeared in a tool
// result is flagged, so a clinician can tell a retrieved source from a
// remembered one.

export interface RetrievedSource {
  title: string;
  url: string;
  origin: string;
}

export class Evidence {
  readonly pmids = new Set<string>();
  readonly dois = new Set<string>();
  readonly urls = new Set<string>();
  readonly ids = new Set<string>();
  readonly sources: RetrievedSource[] = [];
  calls = 0;
  failed = 0;

  addText(text: string) {
    if (!text) return;
    for (const m of text.matchAll(/pm(?:c)?id\W{0,6}(\d{5,9})\b/gi)) this.pmids.add(m[1]);
    for (const m of text.matchAll(/"(?:uid|pmid)"\s*:\s*"?(\d{5,9})"?/gi)) this.pmids.add(m[1]);
    for (const m of text.matchAll(/pubmed\.ncbi\.nlm\.nih\.gov\/(\d{5,9})/gi)) this.pmids.add(m[1]);
    for (const m of text.matchAll(/\b10\.\d{4,9}\/[^\s"'<>\\)\]},;]+/g)) this.dois.add(normaliseDoi(m[0]));
    for (const m of text.matchAll(/\bNCT\d{8}\b/g)) this.ids.add(m[0].toUpperCase());
    for (const m of text.matchAll(/\b[LA]\d{5}\b/g)) this.ids.add(m[0].toUpperCase());
    for (const m of text.matchAll(/\bPMC\d{5,9}\b/gi)) this.ids.add(m[0].toUpperCase());
    for (const m of text.matchAll(/https?:\/\/[^\s"'<>\\)\]}]+/g)) this.urls.add(normaliseUrl(m[0]));
  }

  addSource(source: RetrievedSource) {
    if (!source.url) return;
    this.urls.add(normaliseUrl(source.url));
    this.addText(source.url);
    if (this.sources.length < 40 && !this.sources.some((s) => s.url === source.url)) {
      this.sources.push(source);
    }
  }

  get size(): number {
    return this.pmids.size + this.dois.size + this.urls.size + this.ids.size;
  }
}

export function normaliseDoi(doi: string): string {
  return doi.replace(/^https?:\/\/(dx\.)?doi\.org\//i, "").replace(/[.,;]+$/, "").toLowerCase();
}

export function normaliseUrl(url: string): string {
  try {
    const u = new URL(url.replace(/[.,;]+$/, ""));
    const host = u.hostname.replace(/^www\./, "").toLowerCase();
    const path = u.pathname.replace(/\/+$/, "").toLowerCase();
    return `${host}${path}`;
  } catch {
    return url.trim().toLowerCase();
  }
}

export type CitationStatus = "retrieved" | "earlier" | "unconfirmed";

export interface CitationCheck {
  /** Position of the reference among the reference lines, from zero. */
  index: number;
  n: number | null;
  status: CitationStatus;
}

interface ParsedCitation {
  n: number | null;
  pmid: string;
  doiOrUrl: string;
  raw: string;
}

export function parseCitationLines(text: string): ParsedCitation[] {
  const out: ParsedCitation[] = [];
  for (const line of text.split("\n")) {
    const t = line.trim();
    if (!t.startsWith("{") || !t.endsWith("}") || !t.includes('"ari_citation"')) continue;
    try {
      const j = JSON.parse(t);
      if (typeof j.ari_citation !== "string") continue;
      out.push({
        n: typeof j.n === "number" ? j.n : null,
        pmid: j.pmid == null ? "" : String(j.pmid).replace(/\D/g, ""),
        doiOrUrl: typeof j.doi_or_url === "string" ? j.doi_or_url : "",
        raw: t,
      });
    } catch {
      // A malformed line is shown to the clinician as prose; nothing to check.
    }
  }
  return out;
}

function matches(c: ParsedCitation, ev: Evidence): boolean {
  if (c.pmid && ev.pmids.has(c.pmid)) return true;
  const ref = c.doiOrUrl.trim();
  if (ref) {
    const doi = /10\.\d{4,9}\/\S+/.exec(ref);
    if (doi && ev.dois.has(normaliseDoi(doi[0]))) return true;
    if (/^https?:\/\//i.test(ref)) {
      const url = normaliseUrl(ref);
      if (ev.urls.has(url)) return true;
      // A deep link under a page that was retrieved, or the reverse.
      for (const seen of ev.urls) {
        if (!seen.includes("/") || !url.includes("/")) continue;
        if (url.startsWith(seen) || seen.startsWith(url)) return true;
      }
    }
  }
  const scratch = new Evidence();
  scratch.addText(c.raw);
  for (const id of scratch.ids) if (ev.ids.has(id)) return true;
  for (const pmid of scratch.pmids) if (ev.pmids.has(pmid)) return true;
  return false;
}

/**
 * Check each reference line in the answer against what was retrieved this
 * turn, then against what earlier turns of the conversation already cited.
 */
export function checkCitations(answer: string, ev: Evidence, historyText = ""): CitationCheck[] {
  const earlier = new Evidence();
  earlier.addText(historyText);
  return parseCitationLines(answer).map((c, index) => ({
    index,
    n: c.n,
    status: matches(c, ev) ? "retrieved" : matches(c, earlier) ? "earlier" : "unconfirmed",
  }));
}
