import { motion, useReducedMotion } from "framer-motion";
import { Frame } from "@/components/site/system";

/**
 * Stylised antibiogram for the Ari AMR page. The figures are illustrative
 * (labelled as such in the frame); real figures come from a facility's own
 * CLSI-interpreted isolate data once it is loaded.
 */
const ORGANISMS = ["E. coli", "K. pneumoniae", "P. aeruginosa", "S. aureus", "E. faecalis"];
const AGENTS = ["AMP", "CRO", "PIP-TAZ", "MEM", "CIP", "VAN"];
// Percent susceptible; null means not tested / not applicable.
const GRID: (number | null)[][] = [
  [52, 88, 94, 99, 74, null],
  [null, 86, 90, 97, 85, null],
  [null, null, 84, 82, 76, null],
  [38, null, null, null, 70, 100],
  [96, null, null, null, 68, 97],
];

function tone(v: number | null) {
  if (v == null) return "bg-[#f0f5f3] text-[#9fb1b8]";
  if (v >= 90) return "bg-[#0f766e] text-white";
  if (v >= 75) return "bg-[#5eb3a8] text-white";
  return "bg-[#f6e2c6] text-[#b45309]";
}

export function AntibiogramVisual() {
  const reduce = useReducedMotion();
  return (
    <Frame label="Antibiogram · illustrative">
      <div className="p-4 sm:p-6">
        <div className="overflow-x-auto">
          <table className="w-full border-separate border-spacing-1 text-[12px]">
            <thead>
              <tr>
                <th className="text-left font-mono text-[10px] font-normal uppercase tracking-[0.12em] text-[#6b8089]">% susceptible</th>
                {AGENTS.map((a) => (
                  <th key={a} className="font-mono text-[10px] font-medium text-[#3d5561]">{a}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ORGANISMS.map((o, r) => (
                <tr key={o}>
                  <td className="whitespace-nowrap pr-2 text-[12px] italic text-[#0c2230]">{o}</td>
                  {GRID[r].map((v, c) => (
                    <td key={c} className="p-0">
                      <motion.div
                        className={`flex h-8 min-w-[2.5rem] items-center justify-center rounded-md font-mono tabular-nums ${tone(v)}`}
                        initial={reduce ? false : { opacity: 0, scale: 0.85 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.4, delay: 0.25 + (r + c) * 0.04 }}
                      >
                        {v ?? "·"}
                      </motion.div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[#dbe5e1] pt-4 text-[11px] text-[#6b8089]">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#0f766e]" />≥ 90%</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#5eb3a8]" />75 to 89%</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#f6e2c6]" />&lt; 75%</span>
          <span className="ml-auto font-mono uppercase tracking-[0.1em]">Region · source · updated</span>
        </div>
      </div>
    </Frame>
  );
}

const OUTCOMES = [
  { label: "Stop", cls: "border-[#0c2230]/20 text-[#0c2230]" },
  { label: "Narrow", cls: "border-[#0f766e]/40 bg-[#e2f1ed] text-[#0f766e]" },
  { label: "Continue", cls: "border-[#dbe5e1] text-[#3d5561]" },
  { label: "Escalate", cls: "border-[#b45309]/40 bg-[#fdf6ec] text-[#b45309]" },
  { label: "Switch to oral", cls: "border-[#0f766e]/40 text-[#0f766e]" },
];

/** The 48 to 72 hour review card with its five possible outcomes. */
export function ReviewVisual() {
  return (
    <Frame label="48 to 72 hour review">
      <div className="space-y-4 p-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#6b8089]">Due in</div>
            <div className="font-display text-3xl text-[#0c2230]">06 h 40 m</div>
          </div>
          <span className="rounded-full bg-[#fdf6ec] px-3 py-1 text-[12px] font-semibold text-[#b45309]">Culture resulted</span>
        </div>
        <div className="rounded-xl border border-[#dbe5e1] bg-[#fafbf9] p-4 text-[13px] text-[#3d5561]">
          <div className="flex justify-between"><span>Empiric</span><span className="font-mono text-[#0c2230]">PIP-TAZ 4.5 g q6h</span></div>
          <div className="mt-2 flex justify-between"><span>Isolate</span><span className="italic text-[#0c2230]">E. coli, CRO-S</span></div>
          <div className="mt-2 flex justify-between"><span>Tolerating oral</span><span className="text-[#0f766e]">Yes</span></div>
        </div>
        <div>
          <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#6b8089]">One recorded decision</div>
          <div className="flex flex-wrap gap-2">
            {OUTCOMES.map((o) => (
              <span key={o.label} className={`rounded-full border px-3 py-1 text-[12px] font-medium ${o.cls}`}>{o.label}</span>
            ))}
          </div>
        </div>
      </div>
    </Frame>
  );
}
