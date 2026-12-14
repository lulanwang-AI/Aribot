import {
  BookOpen,
  Building2,
  FileText,
  FlaskConical,
  Landmark,
  Microscope,
  Plug,
  ScrollText,
  type LucideIcon,
} from "lucide-react";
import { ARI_SOURCES, type AriSourceId } from "@shared/ari/capabilities";

const SOURCE_ICONS: Record<AriSourceId, LucideIcon> = {
  pubmed: BookOpen,
  guidelines: ScrollText,
  chembl: FlaskConical,
  "clinical-trials": Microscope,
  "cms-coverage": Landmark,
  "npi-registry": Building2,
  biorxiv: FileText,
};

/** A source from the registry, or a system the clinician connected. */
export function sourceIcon(id: string): LucideIcon {
  return (SOURCE_ICONS as Record<string, LucideIcon>)[id] || Plug;
}

export function sourceLabel(id: string): string {
  return (ARI_SOURCES as Record<string, { label: string }>)[id]?.label || id;
}

/** "Searching PubMed" reads as "Searched PubMed" once the lookup is done. */
export function pastTense(label: string): string {
  return label
    .replace(/^Searching\b/, "Searched")
    .replace(/^Reading\b/, "Read")
    .replace(/^Querying\b/, "Queried")
    .replace(/^Working\b/, "Worked");
}
