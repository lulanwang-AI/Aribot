import { motion, useReducedMotion } from "framer-motion";
import { BookOpen, Database, FileCheck2, MessageSquareText, ShieldCheck } from "lucide-react";
import { Frame } from "@/components/site/system";

const NODES = [
  { icon: MessageSquareText, label: "Question", sub: "capability + mode" },
  { icon: ShieldCheck, label: "PHI guard", sub: "blocked if identifiers" },
  { icon: BookOpen, label: "Evidence", sub: "PubMed, trials, ChEMBL" },
  { icon: FileCheck2, label: "Claims + citations", sub: "structured blocks" },
  { icon: Database, label: "Audit log", sub: "SHA-256 of question" },
];

/** Hero visual: the request path as a vertical chain with a travelling pulse. */
export function PipelineVisual() {
  const reduce = useReducedMotion();
  return (
    <Frame label="ari / request path">
      <div className="relative p-6 md:p-8">
        <div aria-hidden className="absolute bottom-10 left-[51px] top-10 w-px bg-[#dbe5e1] md:left-[59px]" />
        {!reduce && (
          <motion.div
            aria-hidden
            className="absolute left-[48px] h-2 w-2 rounded-full bg-[#0f766e] shadow-[0_0_0_4px_rgba(15,118,110,0.15)] md:left-[56px]"
            initial={{ top: "2.5rem" }}
            animate={{ top: ["2.5rem", "calc(100% - 3rem)"] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut", repeatDelay: 0.6 }}
          />
        )}
        <ol className="relative space-y-4">
          {NODES.map((n, i) => {
            const Icon = n.icon;
            return (
              <motion.li
                key={n.label}
                className="flex items-center gap-4 rounded-xl border border-[#dbe5e1] bg-[#fafbf9] px-4 py-3"
                initial={reduce ? false : { opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, delay: 0.3 + i * 0.12 }}
              >
                <span className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#e2f1ed] text-[#0f766e]">
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[14px] font-semibold text-[#0c2230]">{n.label}</div>
                  <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#6b8089]">{n.sub}</div>
                </div>
                <span className="ml-auto font-mono text-[11px] text-[#6b8089]">{String(i + 1).padStart(2, "0")}</span>
              </motion.li>
            );
          })}
        </ol>
      </div>
    </Frame>
  );
}

function Tag({ children, tone = "teal" }: { children: string; tone?: "teal" | "amber" | "ink" }) {
  const cls =
    tone === "amber" ? "bg-[#fdf6ec] text-[#b45309]" : tone === "ink" ? "bg-[#f0f5f3] text-[#3d5561]" : "bg-[#e2f1ed] text-[#0f766e]";
  return <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] ${cls}`}>{children}</span>;
}

/** An invented, clearly labelled answer showing how blocks render. */
export function AnswerAnatomy() {
  return (
    <div className="space-y-5 p-6 text-[14px] leading-relaxed text-[#3d5561] md:p-7">
      <div className="rounded-xl bg-[#f0f5f3] px-4 py-3">
        <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6b8089]">Question · antibiotic stewardship</div>
        <p className="mt-1 text-[#0c2230]">
          Adult inpatient with uncomplicated cellulitis, no MRSA risk factors, normal renal function. Reasonable empiric choice and duration at our facility?
        </p>
      </div>

      <div className="flex items-center gap-2">
        <Tag tone="ink">ari_section</Tag>
        <span className="text-[13px]">antibiotic_stewardship · mode ari</span>
      </div>

      <div className="space-y-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 font-mono text-[11px] text-[#6b8089]">1</span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Tag tone="ink">ari_step</Tag>
              <Tag>complete</Tag>
            </div>
            <p className="mt-1">Confirmed the presentation fits non-purulent cellulitis and checked for listed MRSA risk factors.</p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <span className="mt-0.5 font-mono text-[11px] text-[#6b8089]">2</span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Tag tone="ink">ari_step</Tag>
              <Tag tone="amber">partial</Tag>
            </div>
            <p className="mt-1">Local streptococcal susceptibility not available in the question; facility antibiogram should be checked.</p>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-[#dbe5e1] p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Tag>ari_claim</Tag>
          <Tag>verified</Tag>
        </div>
        <p className="mt-2 text-[#0c2230]">
          Guideline-based empiric therapy for non-purulent cellulitis targets streptococci; a short course is generally preferred when the patient improves.
          <sup className="ml-0.5 font-mono text-[10px] text-[#0f766e]">[1]</sup>
        </p>
        <p className="mt-2 font-mono text-[11px] text-[#6b8089]">verification_source: IDSA skin and soft tissue guideline</p>
      </div>

      <div className="border-t border-[#dbe5e1] pt-4">
        <div className="flex items-center gap-2">
          <Tag tone="ink">ari_citation</Tag>
        </div>
        <ol className="mt-2 space-y-1 text-[13px]">
          <li>
            <span className="font-mono text-[#0f766e]">[1]</span> IDSA practice guideline, skin and soft tissue infections · <span className="font-mono text-[11px] text-[#6b8089]">evidence class: guideline</span>
          </li>
        </ol>
      </div>

      <p className="text-[12px] italic text-[#6b8089]">Illustrative example written for this page. Not clinical advice.</p>
    </div>
  );
}
