// Single source of truth for Ari's capabilities, shared by the API server and
// the web client. The two copies of this file
//   artifacts/api-server/src/ari/capabilities.ts
//   artifacts/aribots-web/src/shared/ari/capabilities.ts
// must stay byte-identical; `pnpm --filter @workspace/api-server test:ari`
// fails when they drift.
//
// A capability is a use case the clinician picks (or Ari infers). Each one
// names the skill module it loads into the prompt, the knowledge sources it
// may call, the guideline bodies its web retrieval is restricted to, and the
// background reviews it can hand off. The harness attaches only those tools
// for the turn, which keeps answers fast and the tool list relevant.

// General clinical assistant (ARIbots, /aribot).
export const ARIBOTS_CAPABILITY_IDS = [
  "antibiotic_stewardship",
  "wound_skin",
  "pharmacy",
  "ventilator",
  "calculators",
  "clinical_protocols",
  "er_triage",
  "cms_billing",
  "rad_onc_imaging",
] as const;

// Antimicrobial stewardship product (Ari AMR, /ari). Here the chat is an
// adjunct to the deterministic recommendation engine: it explains, cites and
// answers follow-ups, while regimen, dose and duration come from the engine.
export const AMR_CAPABILITY_IDS = [
  "empiric_selection",
  "de_escalation",
  "dosing_monitoring",
  "resistance_patterns",
  "source_control",
  "allergy_assessment",
] as const;

// Declared as a `const` tuple so the server Zod enum and the client UI keep
// the exact literal-string union. Do not change this to a plain array.
export const ACTIVE_CAPABILITY_IDS = [
  ...ARIBOTS_CAPABILITY_IDS,
  ...AMR_CAPABILITY_IDS,
] as const;

export type AriCapabilityId = (typeof ACTIVE_CAPABILITY_IDS)[number];
export type AriProduct = "aribots" | "amr";

export type AriGateType = "location" | "measurement_image" | "none";

export interface AriCapability {
  id: AriCapabilityId;
  displayName: string;
  shortDescription: string;
  inputHint: string;
  acceptsImages: boolean;
  acceptsPdfs: boolean;
  gateRequirement: { type: AriGateType; uiHint: string };
  exampleQueries: string[];
}

export const ARI_CAPABILITIES: AriCapability[] = [
  {
    id: "antibiotic_stewardship",
    displayName: "Antibiotic Stewardship",
    shortDescription:
      "Empiric coverage, de-escalation, and duration grounded in local resistance patterns.",
    inputHint:
      "Describe suspected source, organism if known, allergies, renal function, and patient location or facility.",
    acceptsImages: false,
    acceptsPdfs: true,
    gateRequirement: {
      type: "location",
      uiHint:
        "Include patient location or treating facility - local resistance patterns required",
    },
    exampleQueries: [
      "Empiric coverage for hospital-acquired pneumonia in our ICU.",
      "Step-down options for MSSA bacteremia after 72 hours of cefazolin.",
      "Outpatient parenteral antibiotic therapy for cellulitis at our facility.",
    ],
  },
  {
    id: "wound_skin",
    displayName: "Wound & Skin",
    shortDescription:
      "Wound staging, dressing selection, and infection assessment from a measurable photo.",
    inputHint:
      "Describe wound location, duration, exudate, and patient comorbidities. Photo with size reference required.",
    acceptsImages: true,
    acceptsPdfs: false,
    gateRequirement: {
      type: "measurement_image",
      uiHint: "Upload a photo with a ruler or known-size reference object visible",
    },
    exampleQueries: [
      "Stage and dressing for a sacral pressure ulcer in a bedbound patient.",
      "Is this lower-leg redness cellulitis or stasis dermatitis?",
      "DFU classification and offloading recommendation.",
    ],
  },
  {
    id: "pharmacy",
    displayName: "Pharmacy",
    shortDescription:
      "Dosing, interactions, and renal/hepatic adjustments with primary-source citations.",
    inputHint:
      "Drug name, indication, patient weight, renal/hepatic function, and concomitant medications.",
    acceptsImages: false,
    acceptsPdfs: true,
    gateRequirement: { type: "none", uiHint: "" },
    exampleQueries: [
      "Vancomycin loading and maintenance for a 78-year-old with CrCl 35.",
      "Apixaban dosing in CrCl 22 - preferred alternative?",
      "Tacrolimus interaction risk when starting clarithromycin.",
    ],
  },
  {
    id: "ventilator",
    displayName: "Ventilator",
    shortDescription:
      "Initial settings, mode selection, and troubleshooting for invasive ventilation.",
    inputHint:
      "Indication for intubation, ABG values, plateau pressure, PEEP, and patient ideal body weight.",
    acceptsImages: false,
    acceptsPdfs: true,
    gateRequirement: { type: "none", uiHint: "" },
    exampleQueries: [
      "Initial vent settings for ARDS in a 70 kg IBW patient.",
      "Rising plateau pressure on volume control - next steps.",
      "Weaning protocol after four days on AC/VC for COPD exacerbation.",
    ],
  },
  {
    id: "calculators",
    displayName: "Calculators",
    shortDescription: "Validated clinical scoring tools with explicit input requirements.",
    inputHint:
      "Name the score and provide the inputs (age, vitals, labs, comorbidities).",
    acceptsImages: false,
    acceptsPdfs: true,
    gateRequirement: { type: "none", uiHint: "" },
    exampleQueries: [
      "CHA2DS2-VASc for a 72-year-old woman with HTN and prior TIA.",
      "Wells score for PE in this presenting patient.",
      "MELD-Na with these labs.",
    ],
  },
  {
    id: "clinical_protocols",
    displayName: "Clinical Protocols",
    shortDescription:
      "Step-by-step pathways for common admissions and bedside procedures.",
    inputHint:
      "Name the protocol or procedure and the patient context driving the question.",
    acceptsImages: false,
    acceptsPdfs: true,
    gateRequirement: { type: "none", uiHint: "" },
    exampleQueries: [
      "DKA management protocol for an adult with K 3.2 on presentation.",
      "Rapid sequence intubation drug selection for elevated ICP.",
      "Massive transfusion protocol activation thresholds.",
    ],
  },
  {
    id: "er_triage",
    displayName: "ER Triage",
    shortDescription: "Acuity assessment grounded in ESI v4 with explicit reasoning.",
    inputHint:
      "Chief complaint, vitals, key history, and current level of distress.",
    acceptsImages: false,
    acceptsPdfs: true,
    gateRequirement: { type: "none", uiHint: "" },
    exampleQueries: [
      "ESI level for a 56-year-old with chest pain, BP 150/90, HR 88.",
      "Triage acuity for a febrile post-chemo patient with ANC unknown.",
      "Reassessment criteria for a Level 3 patient awaiting workup.",
    ],
  },
  {
    id: "cms_billing",
    displayName: "CMS Billing",
    shortDescription:
      "Coverage policy, codes, and modifier selection from CMS coverage data.",
    inputHint:
      "Service or procedure, the patient's payer or region if known, and the documentation you have.",
    acceptsImages: false,
    acceptsPdfs: true,
    gateRequirement: { type: "none", uiHint: "" },
    exampleQueries: [
      "Is continuous glucose monitoring covered for this Type 2 diabetic on insulin?",
      "Modifier guidance for billing critical care alongside an ED E/M.",
      "LCD for outpatient cardiac rehab in our jurisdiction.",
    ],
  },
  {
    id: "rad_onc_imaging",
    displayName: "Rad/Onc Imaging",
    shortDescription:
      "Modality selection and follow-up imaging recommendations for oncology workups.",
    inputHint:
      "Suspected diagnosis, organ system, and any prior imaging or pathology results.",
    acceptsImages: true,
    acceptsPdfs: true,
    gateRequirement: { type: "none", uiHint: "" },
    exampleQueries: [
      "Best modality to evaluate a new solid liver lesion in a Hep C patient.",
      "Surveillance imaging interval after stage I melanoma resection.",
      "MRI vs CT for staging a newly diagnosed glioblastoma.",
    ],
  },
  {
    id: "empiric_selection",
    displayName: "Empiric selection",
    shortDescription:
      "Which agents to start before cultures result, weighted by the likely organisms and the regional resistance pattern.",
    inputHint:
      "Give the suspected source, care setting, severity, allergies, renal function and the patient's region or recent travel.",
    acceptsImages: false,
    acceptsPdfs: true,
    gateRequirement: {
      type: "location",
      uiHint: "Include the patient's region or treating facility - empiric choice depends on the local antibiogram",
    },
    exampleQueries: [
      "Empiric cover for ventilator-associated pneumonia on day 8 of intubation.",
      "Patient fell ill in Chennai and presented here with pyelonephritis - which antibiogram applies?",
      "Does this febrile neutropenia case need vancomycin from the start?",
    ],
  },
  {
    id: "de_escalation",
    displayName: "De-escalation and stopping",
    shortDescription:
      "The 48-72 hour decision: stop, narrow, escalate, or switch intravenous to oral.",
    inputHint:
      "Paste the culture and susceptibility panel, the current regimen, and how the patient has responded.",
    acceptsImages: false,
    acceptsPdfs: true,
    gateRequirement: { type: "none", uiHint: "" },
    exampleQueries: [
      "MSSA in blood after 72 hours of vancomycin - what now?",
      "Cultures are negative at 48 hours and the patient is better. Can I stop?",
      "Meets every intravenous-to-oral criterion. Which oral agent covers this isolate?",
    ],
  },
  {
    id: "dosing_monitoring",
    displayName: "Dosing and monitoring",
    shortDescription:
      "Renal and weight-based dosing, therapeutic drug monitoring, and which labs to follow on therapy.",
    inputHint:
      "Give the agent, indication, weight, creatinine clearance, dialysis status and concomitant medications.",
    acceptsImages: false,
    acceptsPdfs: true,
    gateRequirement: { type: "none", uiHint: "" },
    exampleQueries: [
      "Vancomycin AUC-guided dosing for a 78-year-old with a creatinine clearance of 35.",
      "Which labs do I follow on six weeks of daptomycin for osteomyelitis?",
      "Cefepime dosing at a creatinine clearance of 12 and how do I watch for neurotoxicity?",
    ],
  },
  {
    id: "resistance_patterns",
    displayName: "Resistance patterns",
    shortDescription:
      "How regional and facility antibiograms change the empiric choice, and what travel exposure implies.",
    inputHint: "Name the organism, the agent in question and the region or facility.",
    acceptsImages: false,
    acceptsPdfs: true,
    gateRequirement: {
      type: "location",
      uiHint: "Name the region or facility whose antibiogram you want applied",
    },
    exampleQueries: [
      "How does a 62% regional ESBL rate change empiric therapy for urosepsis?",
      "Is ceftriaxone still reasonable for E. coli bacteraemia in our unit?",
      "What resistance should I expect after a month in Eastern Europe?",
    ],
  },
  {
    id: "source_control",
    displayName: "Source control",
    shortDescription:
      "What has to be drained, removed or debrided, and how that changes the duration clock.",
    inputHint: "Describe the focus, any devices or hardware, and what has been done so far.",
    acceptsImages: false,
    acceptsPdfs: true,
    gateRequirement: { type: "none", uiHint: "" },
    exampleQueries: [
      "Infected hernia mesh with MSSA - can the mesh stay in?",
      "When does the duration clock start after a percutaneous drain?",
      "Line-associated candidaemia: does the line have to come out?",
    ],
  },
  {
    id: "allergy_assessment",
    displayName: "Allergy assessment",
    shortDescription:
      "Whether a documented beta-lactam allergy really rules out the best agent, and what the safe alternative is.",
    inputHint: "Give the recorded allergy, the reaction, how severe it was and when it happened.",
    acceptsImages: false,
    acceptsPdfs: true,
    gateRequirement: { type: "none", uiHint: "" },
    exampleQueries: [
      "Childhood penicillin rash - is cefazolin safe for this MSSA bacteraemia?",
      "Documented anaphylaxis to ceftazidime. Is aztreonam still an option?",
      "Which agents remain if the patient reacts to both penicillins and sulfonamides?",
    ],
  },
];

// Build-time check that the registry covers every capability id exactly
// (catches drift between the const tuples above and the registry).
const _registryCoversAll: Record<AriCapabilityId, AriCapability> =
  Object.fromEntries(ARI_CAPABILITIES.map((c) => [c.id, c])) as Record<
    AriCapabilityId,
    AriCapability
  >;
void _registryCoversAll;

export function isActiveCapability(id: string): id is AriCapabilityId {
  return (ACTIVE_CAPABILITY_IDS as readonly string[]).includes(id);
}

export function getCapability(id: AriCapabilityId): AriCapability {
  const c = ARI_CAPABILITIES.find((c) => c.id === id);
  if (!c) {
    throw new Error(`Unknown Ari capability: ${id}`);
  }
  return c;
}

export function productOf(id: AriCapabilityId): AriProduct {
  return (AMR_CAPABILITY_IDS as readonly string[]).includes(id) ? "amr" : "aribots";
}

export function capabilityIdsFor(product: AriProduct): readonly AriCapabilityId[] {
  return product === "amr" ? AMR_CAPABILITY_IDS : ARIBOTS_CAPABILITY_IDS;
}

export function capabilitiesFor(product: AriProduct): AriCapability[] {
  const ids = capabilityIdsFor(product) as readonly string[];
  return ARI_CAPABILITIES.filter((c) => ids.includes(c.id));
}

export const CAPABILITY_REJECTION_MESSAGE =
  "That capability is not currently active. Available capabilities are: " +
  ACTIVE_CAPABILITY_IDS.join(", ") +
  ".";

// ── Knowledge sources ──────────────────────────────────────────────────────
// What a capability may call during a turn. "mcp" sources are remote MCP
// servers; "guidelines" is web search and fetch restricted to the capability's
// guideline bodies. Connected clinical systems (EHR, lab and so on) are
// per-clinician and are added by the harness when `usesConnectedSystems` is
// set.

export const ARI_SOURCE_IDS = [
  "pubmed",
  "guidelines",
  "chembl",
  "clinical-trials",
  "cms-coverage",
  "npi-registry",
  "biorxiv",
] as const;

export type AriSourceId = (typeof ARI_SOURCE_IDS)[number];

export interface AriSource {
  id: AriSourceId;
  label: string;
  kind: "mcp" | "web";
  /** Default MCP endpoint. The Console agent's server list overrides it by name. */
  url?: string;
  description: string;
}

export const ARI_SOURCES: Record<AriSourceId, AriSource> = {
  pubmed: {
    id: "pubmed",
    label: "PubMed",
    kind: "mcp",
    url: "https://pubmed.mcp.claude.com/mcp",
    description: "Peer-reviewed biomedical literature, with full text where it is open access.",
  },
  guidelines: {
    id: "guidelines",
    label: "Society guidelines",
    kind: "web",
    description: "Live search and retrieval limited to guideline bodies and regulators.",
  },
  chembl: {
    id: "chembl",
    label: "ChEMBL",
    kind: "mcp",
    url: "https://hcls.mcp.claude.com/chembl/mcp",
    description: "Drug mechanisms, targets and pharmacology data.",
  },
  "clinical-trials": {
    id: "clinical-trials",
    label: "ClinicalTrials.gov",
    kind: "mcp",
    url: "https://hcls.mcp.claude.com/clinical_trials/mcp",
    description: "Registered trials, eligibility criteria and endpoints.",
  },
  "cms-coverage": {
    id: "cms-coverage",
    label: "CMS Coverage",
    kind: "mcp",
    url: "https://hcls.mcp.claude.com/cms_coverage/mcp",
    description: "National and local coverage determinations.",
  },
  "npi-registry": {
    id: "npi-registry",
    label: "NPI Registry",
    kind: "mcp",
    url: "https://hcls.mcp.claude.com/npi_registry/mcp",
    description: "Provider and organisation identifiers.",
  },
  biorxiv: {
    id: "biorxiv",
    label: "medRxiv and bioRxiv",
    kind: "mcp",
    url: "https://hcls.mcp.claude.com/biorxiv/mcp",
    description: "Preprints. Not peer reviewed; used only in background reviews and labelled as such.",
  },
};

// ── Background reviews ─────────────────────────────────────────────────────
// Longer, deeper passes that run beside the conversation. The clinician keeps
// chatting while one runs and the finished report lands in the thread.

export const ARI_REVIEW_KINDS = [
  "evidence_review",
  "guideline_crosscheck",
  "trial_search",
  "drug_safety",
  "coverage_check",
] as const;

export type AriReviewKind = (typeof ARI_REVIEW_KINDS)[number];

export interface AriReview {
  kind: AriReviewKind;
  label: string;
  description: string;
  sources: AriSourceId[];
}

export const ARI_REVIEWS: Record<AriReviewKind, AriReview> = {
  evidence_review: {
    kind: "evidence_review",
    label: "Evidence review",
    description:
      "Searches the literature in depth, grades what it finds and reconciles it with current guidelines.",
    sources: ["pubmed", "guidelines", "clinical-trials", "biorxiv"],
  },
  guideline_crosscheck: {
    kind: "guideline_crosscheck",
    label: "Guideline cross-check",
    description:
      "Compares what the major societies recommend, with dates, strength of recommendation and where they disagree.",
    sources: ["guidelines", "pubmed"],
  },
  trial_search: {
    kind: "trial_search",
    label: "Trial search",
    description: "Finds recruiting and recently completed trials relevant to the case.",
    sources: ["clinical-trials", "pubmed"],
  },
  drug_safety: {
    kind: "drug_safety",
    label: "Drug safety check",
    description:
      "Interactions, organ-function dosing, boxed warnings and monitoring from labels and primary literature.",
    sources: ["guidelines", "pubmed", "chembl"],
  },
  coverage_check: {
    kind: "coverage_check",
    label: "Coverage check",
    description: "National and local coverage rules, required documentation and codes.",
    sources: ["cms-coverage", "guidelines", "npi-registry"],
  },
};

export function isReviewKind(kind: string): kind is AriReviewKind {
  return (ARI_REVIEW_KINDS as readonly string[]).includes(kind);
}

// ── Harness wiring per capability ──────────────────────────────────────────

export interface AriCapabilityHarness {
  /** Sources attached to a normal turn, in priority order. */
  sources: AriSourceId[];
  /** Names shown to the clinician for the guideline bodies searched. */
  guidelineBodies: string[];
  /** Domains the guideline search and fetch tools are restricted to. */
  guidelineDomains: string[];
  /** Whether the clinician's connected systems (EHR, lab) are attached. */
  usesConnectedSystems: boolean;
  /** Background reviews offered from this capability. */
  reviews: AriReviewKind[];
  /** Words that route an unlabelled question to this capability. */
  keywords: string[];
  /**
   * Terms specific enough to route a question on their own, such as a named
   * score or a triage system. Optional; scored above ordinary keywords.
   */
  anchors?: string[];
}

const PUBMED_DOMAINS = ["pubmed.ncbi.nlm.nih.gov", "ncbi.nlm.nih.gov"];
const ID_BODIES = ["IDSA", "CDC", "WHO", "NICE", "ESCMID", "SCCM", "ASHP"];
const ID_DOMAINS = [
  "idsociety.org",
  "cdc.gov",
  "who.int",
  "nice.org.uk",
  "escmid.org",
  "sccm.org",
  "ashp.org",
  "eucast.org",
  "fda.gov",
  "dailymed.nlm.nih.gov",
  ...PUBMED_DOMAINS,
];

export const CAPABILITY_HARNESS: Record<AriCapabilityId, AriCapabilityHarness> = {
  antibiotic_stewardship: {
    sources: ["pubmed", "guidelines"],
    guidelineBodies: ID_BODIES,
    guidelineDomains: ID_DOMAINS,
    usesConnectedSystems: true,
    reviews: ["guideline_crosscheck", "evidence_review", "drug_safety"],
    keywords: [
      "antibiotic", "antimicrobial", "empiric", "bacteremia", "bacteraemia", "sepsis", "pneumonia",
      "cellulitis", "uti", "pyelonephritis", "mrsa", "mssa", "esbl", "de-escalat", "culture",
      "susceptib", "antibiogram", "c. diff", "osteomyelitis", "endocarditis", "meningitis",
      "cystitis", "urinary tract infection", "bacteriuria", "urine culture", "clostridioides",
      "resistance", "resistant",
    ],
    anchors: ["antibiotic", "antimicrobial", "bacteremia", "bacteraemia", "bacteriuria", "cystitis", "c. difficile"],
  },
  wound_skin: {
    sources: ["pubmed", "guidelines"],
    guidelineBodies: ["WOCN", "NPIAP", "IWGDF", "IDSA", "NICE"],
    guidelineDomains: [
      "wocn.org", "npiap.com", "iwgdfguidelines.org", "idsociety.org", "nice.org.uk",
      "cochranelibrary.com", ...PUBMED_DOMAINS,
    ],
    usesConnectedSystems: true,
    reviews: ["evidence_review", "guideline_crosscheck"],
    keywords: [
      "wound", "ulcer", "pressure injury", "dressing", "debrid", "exudate", "skin tear", "dfu",
      "diabetic foot", "stasis", "burn", "rash", "eschar", "granulation", "slough",
    ],
    anchors: ["pressure injury", "pressure ulcer", "diabetic foot", "wound"],
  },
  pharmacy: {
    sources: ["pubmed", "guidelines", "chembl"],
    guidelineBodies: ["FDA labels (DailyMed)", "ASHP", "KDIGO", "NICE", "EMA"],
    guidelineDomains: [
      "dailymed.nlm.nih.gov", "fda.gov", "accessdata.fda.gov", "ashp.org", "kdigo.org",
      "nice.org.uk", "ema.europa.eu", ...PUBMED_DOMAINS,
    ],
    usesConnectedSystems: true,
    reviews: ["drug_safety", "evidence_review"],
    keywords: [
      "dose", "dosing", "interaction", "renal adjust", "hepatic adjust", "crcl", "egfr", "mg/kg",
      "loading dose", "taper", "contraindicat", "pharmacokinetic", "half-life", "anticoag",
      "apixaban", "warfarin", "tacrolimus", "titrat",
      "renal dose", "dose adjust", "dosage", "label", "drug", "medication", "inr", "statin",
      "anticoagul", "twice daily", "nightly", "once daily", "vitamin k", "side effect",
      "dialysis", "drug level", "level came back", "combine", "together with", "safe to give",
    ],
    anchors: ["renal dose", "dose adjust", "interaction", "contraindicat", "dosage", "label"],
  },
  ventilator: {
    sources: ["pubmed", "guidelines"],
    guidelineBodies: ["ATS", "SCCM", "CHEST", "ESICM", "ARDSNet"],
    guidelineDomains: [
      "thoracic.org", "sccm.org", "chestnet.org", "esicm.org", "ardsnet.org", "nice.org.uk",
      ...PUBMED_DOMAINS,
    ],
    usesConnectedSystems: true,
    reviews: ["evidence_review", "guideline_crosscheck"],
    keywords: [
      "ventilat", "peep", "plateau", "tidal volume", "ards", "intubat", "extubat", "wean",
      "fio2", "driving pressure", "prone", "niv", "bipap", "hfnc", "abg",
    ],
    anchors: ["ventilator", "peep", "ards", "tidal volume", "plateau", "extubat", "wean", "weaning", "breathing trial"],
  },
  calculators: {
    sources: ["guidelines", "pubmed"],
    guidelineBodies: ["MDCalc", "AHA/ACC", "ESC", "original derivation studies"],
    guidelineDomains: [
      "mdcalc.com", "ahajournals.org", "acc.org", "escardio.org", "kdigo.org", ...PUBMED_DOMAINS,
    ],
    usesConnectedSystems: true,
    reviews: ["evidence_review"],
    keywords: [
      "score", "calculat", "cha2ds2", "wells", "meld", "curb-65", "sofa", "qsofa", "apache",
      "has-bled", "heart score", "timi", "grace", "perc", "child-pugh", "gcs", "nihss", "bmi",
      "anion gap", "corrected", "fena", "cockcroft", "creatinine clearance", "meld-na", "points",
    ],
    anchors: [
      "cha2ds2", "wells", "meld", "curb-65", "curb65", "sofa", "qsofa", "has-bled", "heart score",
      "timi", "child-pugh", "nihss", "anion gap", "fena", "cockcroft", "corrected sodium",
      "corrected calcium", "abcd2", "psi", "perc", "score",
    ],
  },
  clinical_protocols: {
    sources: ["pubmed", "guidelines"],
    guidelineBodies: ["SCCM", "AHA/ACC", "ADA", "ACEP", "NICE", "KDIGO", "GOLD", "GINA", "ACOG", "AAP", "USPSTF"],
    guidelineDomains: [
      "sccm.org", "ahajournals.org", "acc.org", "diabetesjournals.org", "acep.org", "nice.org.uk",
      "cdc.gov", "who.int", "kdigo.org", "goldcopd.org", "ginasthma.org", "escardio.org",
      "acog.org", "aap.org", "aafp.org", "uspreventiveservicestaskforce.org",
      "cochranelibrary.com", ...PUBMED_DOMAINS,
    ],
    usesConnectedSystems: true,
    reviews: ["guideline_crosscheck", "evidence_review", "trial_search"],
    keywords: [
      "protocol", "pathway", "dka", "management of", "workup", "guideline", "algorithm",
      "transfusion", "rsi", "stroke", "stemi", "acs", "heart failure", "copd", "asthma",
      "hyperkal", "hyponat", "screening", "septic shock", "sepsis", "anaphyla", "epinephrine",
      "resuscitat", "cardiac arrest", "first hour", "insulin drip", "status epilepticus",
    ],
    anchors: [
      "protocol", "dka", "rsi", "septic shock", "surviving sepsis", "anaphyla", "massive transfusion",
      "cardiac arrest", "status epilepticus", "induction agent",
    ],
  },
  er_triage: {
    sources: ["guidelines", "pubmed"],
    guidelineBodies: ["ACEP", "ENA", "AHRQ (ESI)", "AHA"],
    guidelineDomains: [
      "acep.org", "ena.org", "ahrq.gov", "ahajournals.org", "nice.org.uk", ...PUBMED_DOMAINS,
    ],
    usesConnectedSystems: true,
    reviews: ["guideline_crosscheck"],
    keywords: ["triage", "esi", "acuity", "chief complaint", "disposition", "red flag"],
    anchors: ["triage", "esi", "acuity"],
  },
  cms_billing: {
    sources: ["cms-coverage", "guidelines", "npi-registry"],
    guidelineBodies: ["CMS", "Medicare", "HHS OIG", "AMA (CPT)"],
    guidelineDomains: ["cms.gov", "medicare.gov", "hhs.gov", "oig.hhs.gov", "ama-assn.org"],
    usesConnectedSystems: false,
    reviews: ["coverage_check"],
    keywords: [
      "billing", "cpt", "icd-10", "icd10", "modifier", "lcd", "ncd", "coverage", "medicare",
      "medicaid", "reimburs", "prior auth", "e/m", "hcpcs", "npi", "claim", "denial",
    ],
    anchors: ["billing", "cpt", "modifier", "medicare", "medicaid", "lcd", "ncd", "coverage", "e/m", "prior auth", "denied claim", "appeal"],
  },
  rad_onc_imaging: {
    sources: ["pubmed", "guidelines", "clinical-trials"],
    guidelineBodies: ["ACR Appropriateness Criteria", "NCCN", "ASCO", "ASTRO", "ESMO", "NCI"],
    guidelineDomains: [
      "acr.org", "nccn.org", "asco.org", "astro.org", "esmo.org", "cancer.gov", "rsna.org",
      "nice.org.uk", ...PUBMED_DOMAINS,
    ],
    usesConnectedSystems: true,
    reviews: ["evidence_review", "trial_search", "guideline_crosscheck"],
    keywords: [
      "imaging", "mri", "ct ", "pet", "ultrasound", "modality", "contrast", "staging",
      "surveillance", "lesion", "nodule", "tumor", "tumour", "oncolog", "radiation", "radiother",
      "metasta", "biopsy", "gadolinium", "li-rads", "fleischner", "radiology",
    ],
    anchors: ["imaging", "gadolinium", "li-rads", "fleischner", "mri", "pet", "staging", "nodule"],
  },
  empiric_selection: {
    sources: ["pubmed", "guidelines"],
    guidelineBodies: ID_BODIES,
    guidelineDomains: ID_DOMAINS,
    usesConnectedSystems: true,
    reviews: ["guideline_crosscheck", "evidence_review"],
    keywords: ["empiric", "before cultures", "start", "cover for", "initial therapy"],
  },
  de_escalation: {
    sources: ["pubmed", "guidelines"],
    guidelineBodies: ID_BODIES,
    guidelineDomains: ID_DOMAINS,
    usesConnectedSystems: true,
    reviews: ["guideline_crosscheck", "evidence_review"],
    keywords: ["de-escalat", "narrow", "stop", "iv to oral", "oral step", "duration", "48 hours", "72 hours"],
  },
  dosing_monitoring: {
    sources: ["pubmed", "guidelines", "chembl"],
    guidelineBodies: ["ASHP/IDSA dosing guidelines", "FDA labels (DailyMed)", "KDIGO"],
    guidelineDomains: [...ID_DOMAINS, "kdigo.org", "accessdata.fda.gov"],
    usesConnectedSystems: true,
    reviews: ["drug_safety", "evidence_review"],
    keywords: ["dose", "dosing", "auc", "trough", "level", "monitor", "crcl", "dialysis", "neurotox"],
  },
  resistance_patterns: {
    sources: ["pubmed", "guidelines"],
    guidelineBodies: ["CDC", "WHO GLASS", "ECDC", "EUCAST", "IDSA"],
    guidelineDomains: [...ID_DOMAINS, "ecdc.europa.eu"],
    usesConnectedSystems: true,
    reviews: ["evidence_review", "guideline_crosscheck"],
    keywords: ["resistan", "antibiogram", "esbl", "cre", "vre", "mrsa rate", "travel", "regional"],
  },
  source_control: {
    sources: ["pubmed", "guidelines"],
    guidelineBodies: ["IDSA", "SIS", "SCCM", "NICE"],
    guidelineDomains: [...ID_DOMAINS, "sisna.org"],
    usesConnectedSystems: true,
    reviews: ["evidence_review", "guideline_crosscheck"],
    keywords: ["source control", "drain", "abscess", "debrid", "line removal", "hardware", "mesh", "catheter"],
  },
  allergy_assessment: {
    sources: ["pubmed", "guidelines"],
    guidelineBodies: ["AAAAI", "IDSA", "CDC", "NICE"],
    guidelineDomains: [...ID_DOMAINS, "aaaai.org"],
    usesConnectedSystems: true,
    reviews: ["evidence_review", "drug_safety"],
    keywords: ["allerg", "anaphyla", "cross-react", "penicillin rash", "delabel", "hives", "beta-lactam"],
  },
};

// Used when no capability is chosen and none can be inferred from the question.
export const GENERAL_HARNESS: AriCapabilityHarness = {
  sources: ["pubmed", "guidelines"],
  guidelineBodies: ["NICE", "CDC", "WHO", "AHA/ACC", "IDSA", "SCCM", "ADA", "KDIGO", "USPSTF", "Cochrane"],
  guidelineDomains: [
    "nice.org.uk", "cdc.gov", "who.int", "ahajournals.org", "acc.org", "idsociety.org", "sccm.org",
    "diabetesjournals.org", "kdigo.org", "uspreventiveservicestaskforce.org", "cochranelibrary.com",
    "fda.gov", "dailymed.nlm.nih.gov", "escardio.org", "acog.org", "aap.org", "aafp.org",
    "nccn.org", "acr.org", ...PUBMED_DOMAINS,
  ],
  usesConnectedSystems: true,
  reviews: ["evidence_review", "guideline_crosscheck", "trial_search", "drug_safety"],
  keywords: [],
};

export function harnessFor(id: AriCapabilityId | null | undefined): AriCapabilityHarness {
  return id ? CAPABILITY_HARNESS[id] : GENERAL_HARNESS;
}
