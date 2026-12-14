/**
 * Parser for Ari's structured block stream.
 *
 * The Ari system prompt instructs the model to interleave four JSON block
 * shapes with prose:
 *   - { "ari_section": "<capability>", "mode": "ari" | "er" }
 *   - { "ari_claim": "<text>", "verified": <bool>, "verification_source": "<text>" }
 *   - { "ari_citation": "<source>", "doi_or_url": "<url>", "evidence_class": "<class>" }
 *   - { "ari_step": <n>, "description": "<text>", "status": "complete|partial|no_result", "partial_results": "<text>" }
 *
 * Each JSON block lives on its own line. Everything else is prose.
 *
 * The current answer format is Markdown with inline [n] markers, then one
 * numbered `ari_citation` line per reference (with `n`, `title`, `pmid`), and
 * an optional final { "ari_followups": ["...", "..."] } line. The section,
 * claim and step shapes are still parsed so saved conversations keep rendering.
 */

export type AriSectionBlock = {
  kind: "section";
  capability: string;
  mode: "ari" | "er";
};

export type AriClaimBlock = {
  kind: "claim";
  claim: string;
  verified: boolean;
  verificationSource: string;
};

export type AriCitationBlock = {
  kind: "citation";
  source: string;
  title: string;
  doiOrUrl: string;
  evidenceClass: string;
  /** Reference number matching the inline [n] markers; 0 when unnumbered. */
  n: number;
  pmid: string;
};

export type AriFollowupsBlock = {
  kind: "followups";
  questions: string[];
};

export type AriStepBlock = {
  kind: "step";
  stepNumber: number;
  description: string;
  status: "complete" | "partial" | "no_result";
  partialResults: string;
};

export type AriProseBlock = {
  kind: "prose";
  text: string;
};

export type AriBlock =
  | AriSectionBlock
  | AriClaimBlock
  | AriCitationBlock
  | AriStepBlock
  | AriFollowupsBlock
  | AriProseBlock;

const KNOWN_KEYS = new Set([
  "ari_section",
  "ari_claim",
  "ari_citation",
  "ari_step",
  "ari_followups",
]);

/**
 * Heuristic: a line that, after trimming, starts with `{` and ends with `}`
 * is a candidate for a structured block. We then attempt JSON.parse.
 */
function isCandidateJsonLine(line: string): boolean {
  const t = line.trim();
  return t.startsWith("{") && t.endsWith("}");
}

function tryParseStructured(line: string): AriBlock | null {
  if (!isCandidateJsonLine(line)) return null;
  let parsed: any;
  try {
    parsed = JSON.parse(line.trim());
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;

  if (typeof parsed.ari_section === "string") {
    const mode: "ari" | "er" = parsed.mode === "er" ? "er" : "ari";
    return {
      kind: "section",
      capability: String(parsed.ari_section),
      mode,
    };
  }

  if (typeof parsed.ari_claim === "string") {
    return {
      kind: "claim",
      claim: parsed.ari_claim,
      verified: parsed.verified === true,
      verificationSource:
        typeof parsed.verification_source === "string"
          ? parsed.verification_source
          : "",
    };
  }

  if (typeof parsed.ari_citation === "string") {
    return {
      kind: "citation",
      source: parsed.ari_citation,
      title:
        typeof parsed.title === "string" ? parsed.title : "",
      doiOrUrl:
        typeof parsed.doi_or_url === "string" ? parsed.doi_or_url : "",
      evidenceClass:
        typeof parsed.evidence_class === "string"
          ? parsed.evidence_class
          : "",
      n:
        typeof parsed.n === "number" && Number.isFinite(parsed.n)
          ? Math.max(0, Math.floor(parsed.n))
          : 0,
      pmid:
        typeof parsed.pmid === "string"
          ? parsed.pmid.trim()
          : typeof parsed.pmid === "number"
            ? String(parsed.pmid)
            : "",
    };
  }

  if (Array.isArray(parsed.ari_followups)) {
    return {
      kind: "followups",
      questions: parsed.ari_followups
        .filter((q: unknown): q is string => typeof q === "string")
        .map((q: string) => q.trim())
        .filter((q: string) => q.length > 0)
        .slice(0, 4),
    };
  }

  if (typeof parsed.ari_step === "number") {
    const status =
      parsed.status === "partial" || parsed.status === "no_result"
        ? parsed.status
        : "complete";
    return {
      kind: "step",
      stepNumber: parsed.ari_step,
      description:
        typeof parsed.description === "string" ? parsed.description : "",
      status,
      partialResults:
        typeof parsed.partial_results === "string"
          ? parsed.partial_results
          : "",
    };
  }

  // JSON parsed but isn't one of our known structured shapes - treat as prose.
  // Quick filter: contains a known key but in unexpected shape - still prose.
  for (const k of Array.from(KNOWN_KEYS)) {
    if (k in parsed) return null;
  }
  return null;
}

/**
 * Parse a fully-received Ari response into ordered blocks.
 *
 * Rules:
 * - Each line is independently inspected. Successful structured parses become
 *   their own block.
 * - Other lines are accumulated into a single prose block. Consecutive prose
 *   lines collapse with `\n` separators. Blank lines between blocks are
 *   discarded; blank lines inside a prose run preserve paragraph structure.
 * - Lines that look like JSON but fail to parse fall through to prose so the
 *   user can still see the (presumably corrupted) text.
 */
export function parseAriStream(fullText: string): AriBlock[] {
  const blocks: AriBlock[] = [];
  const lines = fullText.split("\n");

  let proseBuffer: string[] = [];
  let proseHadContent = false;

  const flushProse = () => {
    // Trim trailing blanks; keep interior blanks as paragraph breaks.
    while (proseBuffer.length && proseBuffer[proseBuffer.length - 1] === "") {
      proseBuffer.pop();
    }
    while (proseBuffer.length && proseBuffer[0] === "") {
      proseBuffer.shift();
    }
    if (proseBuffer.length === 0) {
      proseBuffer = [];
      proseHadContent = false;
      return;
    }
    blocks.push({ kind: "prose", text: proseBuffer.join("\n") });
    proseBuffer = [];
    proseHadContent = false;
  };

  for (const line of lines) {
    const structured = tryParseStructured(line);
    if (structured) {
      flushProse();
      blocks.push(structured);
      continue;
    }
    // Skip leading blanks until we have prose content.
    if (line.trim().length === 0 && !proseHadContent) {
      continue;
    }
    proseBuffer.push(line);
    if (line.trim().length > 0) proseHadContent = true;
  }
  flushProse();

  return blocks;
}

export interface PartialParseResult {
  blocks: AriBlock[];
  trailingBuffer: string;
}

/**
 * Parse a partial stream. Splits committed lines (everything before the last
 * `\n`) and parses them; the trailing fragment after the final newline is
 * returned as `trailingBuffer` and rendered as live-typing prose by the UI.
 *
 * Note: a fully-formed JSON line MUST end with `\n` to be parsed as a
 * structured block. Otherwise it stays in trailingBuffer until a newline
 * arrives - this prevents flickering between "looks like prose" and "looks
 * like JSON" while a block is mid-stream.
 */
export function parseAriStreamPartial(streamText: string): PartialParseResult {
  const lastNewline = streamText.lastIndexOf("\n");
  if (lastNewline === -1) {
    return { blocks: [], trailingBuffer: streamText };
  }
  const committed = streamText.slice(0, lastNewline);
  const trailing = streamText.slice(lastNewline + 1);
  return {
    blocks: parseAriStream(committed),
    trailingBuffer: trailing,
  };
}

/**
 * Convenience: pull just the prose text out of an assistant message for
 * clipboard / "Copy clinical summary" usage.
 */
export function extractProseOnly(blocks: AriBlock[]): string {
  return blocks
    .filter((b): b is AriProseBlock => b.kind === "prose")
    .map((b) => b.text)
    .join("\n\n")
    .trim();
}

/** The citation blocks of an answer, in order. */
export function citationsOf(blocks: AriBlock[]): AriCitationBlock[] {
  return blocks.filter((b): b is AriCitationBlock => b.kind === "citation");
}

/**
 * Where a citation's identifier leads. Ari writes a bare DOI, a URL or a
 * PubMed id; this turns whichever it gave into a link a clinician can open.
 */
export function citationHref(c: AriCitationBlock): string {
  const raw = c.doiOrUrl.trim();
  if (/^https?:\/\//i.test(raw)) return raw;
  const doi = raw.replace(/^doi:\s*/i, "");
  if (/^10\.\d{4,9}\/\S+$/.test(doi)) return `https://doi.org/${doi}`;
  if (/^\d{4,9}$/.test(c.pmid)) return `https://pubmed.ncbi.nlm.nih.gov/${c.pmid}/`;
  return "";
}
