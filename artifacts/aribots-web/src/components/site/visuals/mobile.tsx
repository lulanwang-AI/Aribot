import { motion, useReducedMotion } from "framer-motion";

/** A plain phone outline holding a few schematic rows of an app screen. */
function Phone({ title, accent, rows, className = "" }: { title: string; accent: string; rows: { label: string; hint: string }[]; className?: string }) {
  return (
    <div className={`w-[180px] rounded-[2rem] border border-[#c9d6d1] bg-[#0c2230] p-2 shadow-[0_30px_70px_-35px_rgba(12,34,48,0.55)] sm:w-[200px] ${className}`}>
      <div className="overflow-hidden rounded-[1.6rem] bg-[#fafbf9]">
        <div className="flex justify-center pt-2">
          <span className="h-1.5 w-14 rounded-full bg-[#dbe5e1]" />
        </div>
        <div className="px-3.5 pb-4 pt-3">
          <div className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#6b8089]">ARIbots</div>
          <div className="mt-0.5 text-[13px] font-semibold text-[#0c2230]">{title}</div>
          <div className="mt-3 space-y-2">
            {rows.map((r) => (
              <div key={r.label} className="rounded-lg border border-[#dbe5e1] bg-white px-2.5 py-2">
                <div className="flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: accent }} />
                  <span className="text-[11px] font-semibold text-[#0c2230]">{r.label}</span>
                </div>
                <div className="mt-0.5 text-[10px] leading-snug text-[#6b8089]">{r.hint}</div>
              </div>
            ))}
          </div>
          <div className="mt-3 rounded-full py-1.5 text-center text-[10px] font-semibold text-white" style={{ backgroundColor: accent }}>
            Ask Ari
          </div>
        </div>
      </div>
    </div>
  );
}

/** Three phones, one per workspace, fanned out with a slow float. */
export function PhoneTrio() {
  const reduce = useReducedMotion();
  const float = (d: number) =>
    reduce ? undefined : { y: [0, -8, 0], transition: { duration: 6, repeat: Infinity, ease: "easeInOut" as const, delay: d } };
  return (
    <div className="relative mx-auto flex h-[380px] max-w-[520px] items-center justify-center sm:h-[420px]">
      <motion.div className="absolute left-0 top-10 -rotate-6" animate={float(0.4)}>
        <Phone
          title="Ward worklist"
          accent="#b45309"
          rows={[
            { label: "Review due · Bed 12", hint: "Culture resulted 2 h ago" },
            { label: "IV to oral candidate", hint: "Meets switch criteria" },
          ]}
        />
      </motion.div>
      <motion.div className="absolute right-0 top-10 rotate-6" animate={float(0.8)}>
        <Phone
          title="Today's schedule"
          accent="#0c2230"
          rows={[
            { label: "09:30 · Follow-up", hint: "Chart and last note ready" },
            { label: "In-basket · 3", hint: "Results to acknowledge" },
          ]}
        />
      </motion.div>
      <motion.div className="relative z-10" animate={float(0)}>
        <Phone
          title="Ari"
          accent="#0f766e"
          rows={[
            { label: "Question", hint: "Dictated, screened for PHI" },
            { label: "Answer with citations", hint: "Read aloud on request" },
            { label: "Triage cases", hint: "From the community" },
          ]}
        />
      </motion.div>
    </div>
  );
}
