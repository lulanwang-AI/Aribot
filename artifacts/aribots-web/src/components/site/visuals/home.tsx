import { motion, useReducedMotion } from "framer-motion";
import { Activity, FileText, ShieldCheck, Stethoscope } from "lucide-react";
import { Frame } from "@/components/site/system";

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Illustrative mock of an Ari answer: a question, structured claims with
 * numbered citations, and a source list. Content is a generic teaching
 * example, not a real patient or a measured result.
 */
export function AriAnswerMock() {
  const reduce = useReducedMotion();
  const claims = [
    { text: "Obtain blood cultures before the first antibiotic dose when it does not delay therapy.", n: 1 },
    { text: "Narrow therapy once susceptibilities return, guided by the local antibiogram.", n: 2 },
    { text: "Reassess at 48 to 72 hours and document the indication and planned duration.", n: 3 },
  ];
  const appear = (i: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.5, ease: EASE, delay: 0.5 + i * 0.35 },
        };
  return (
    <Frame label="Ari · Evidence mode" className="text-left" >
      <div className="space-y-4 p-5 md:p-6" data-testid="mock-ari-answer">
        <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-[#0c2230] px-4 py-3 text-[14px] leading-relaxed text-white">
          Suspected gram-negative bacteremia. What should the first 72 hours of stewardship look like?
        </div>
        <div className="rounded-2xl rounded-tl-sm border border-[#dbe5e1] bg-[#fafbf9] p-4">
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#0f766e]">
            <motion.span
              className="h-1.5 w-1.5 rounded-full bg-[#0f766e]"
              animate={reduce ? undefined : { opacity: [1, 0.3, 1] }}
              transition={{ duration: 1.6, repeat: Infinity }}
            />
            Structured answer
          </div>
          <ul className="mt-3 space-y-2.5">
            {claims.map((c, i) => (
              <motion.li key={c.n} {...appear(i)} className="flex gap-3 text-[14px] leading-relaxed text-[#0c2230]">
                <span className="mt-0.5 font-mono text-[11px] text-[#6b8089]">claim</span>
                <span>
                  {c.text}
                  <span className="ml-1 align-super font-mono text-[10px] text-[#0f766e]">[{c.n}]</span>
                </span>
              </motion.li>
            ))}
          </ul>
          <motion.div {...appear(3)} className="mt-4 border-t border-[#dbe5e1] pt-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6b8089]">Sources</div>
            <ol className="mt-1.5 space-y-1 text-[12px] text-[#3d5561]">
              <li><span className="font-mono text-[#0f766e]">[1]</span> Surviving Sepsis Campaign guideline</li>
              <li><span className="font-mono text-[#0f766e]">[2]</span> IDSA/SHEA stewardship guideline, 2016</li>
              <li><span className="font-mono text-[#0f766e]">[3]</span> CDC Core Elements of Hospital Stewardship</li>
            </ol>
          </motion.div>
        </div>
        <motion.div {...appear(4)} className="flex items-center gap-2 text-[12px] text-[#6b8089]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#0f766e]" />
          PHI guard passed · question hashed in the audit log
        </motion.div>
      </div>
    </Frame>
  );
}

/** Three workspaces around one shared layer, drawn in when visible. */
export function WorkspaceDiagram() {
  const reduce = useReducedMotion();
  const nodes = [
    { icon: Stethoscope, label: "ARIbots AI", sub: "Answer the question", x: "8%", y: "10%" },
    { icon: Activity, label: "Ari AMR", sub: "Protect the next decision", x: "56%", y: "10%" },
    { icon: FileText, label: "Ari EMR", sub: "Carry the story forward", x: "32%", y: "70%" },
  ];
  return (
    <Frame label="One platform">
      <div className="relative aspect-[4/3] w-full bg-[#fafbf9]" data-testid="diagram-workspaces">
        <svg viewBox="0 0 400 300" className="absolute inset-0 h-full w-full" aria-hidden>
          {[
            "M110 70 L200 150",
            "M290 70 L200 150",
            "M200 230 L200 150",
          ].map((d, i) => (
            <motion.path
              key={d}
              d={d}
              stroke="#0f766e"
              strokeOpacity={0.45}
              strokeWidth={1.5}
              strokeDasharray="4 4"
              fill="none"
              initial={reduce ? false : { pathLength: 0 }}
              whileInView={{ pathLength: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 1, delay: 0.3 + i * 0.2, ease: EASE }}
            />
          ))}
          <circle cx="200" cy="150" r="34" fill="#e2f1ed" stroke="#0f766e" strokeOpacity={0.4} />
          <text x="200" y="146" textAnchor="middle" className="fill-[#0c2230]" style={{ font: "600 11px Manrope, sans-serif" }}>
            Shared layer
          </text>
          <text x="200" y="161" textAnchor="middle" className="fill-[#6b8089]" style={{ font: "10px 'DM Mono', monospace" }}>
            model · PHI guard · audit
          </text>
        </svg>
        {nodes.map((n, i) => {
          const Icon = n.icon;
          return (
            <motion.div
              key={n.label}
              className="absolute w-[36%] rounded-xl border border-[#dbe5e1] bg-white p-3 shadow-[0_12px_30px_-20px_rgba(12,34,48,0.4)]"
              style={{ left: n.x, top: n.y }}
              initial={reduce ? false : { opacity: 0, scale: 0.94 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.1 + i * 0.15, ease: EASE }}
            >
              <div className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-[#0f766e]" />
                <span className="text-[13px] font-semibold text-[#0c2230]">{n.label}</span>
              </div>
              <div className="mt-1 text-[11px] text-[#6b8089]">{n.sub}</div>
            </motion.div>
          );
        })}
      </div>
    </Frame>
  );
}

/** Pipeline strip used on the platform page: question to audited answer. */
export function PipelineStrip() {
  const stages = ["Question", "PHI guard", "Model", "Structured claims", "Citations", "Audit log"];
  const reduce = useReducedMotion();
  return (
    <div className="mt-12 flex flex-wrap items-center gap-2" data-testid="pipeline-strip">
      {stages.map((s, i) => (
        <motion.div
          key={s}
          className="flex items-center gap-2"
          initial={reduce ? false : { opacity: 0, x: -8 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, delay: i * 0.1, ease: EASE }}
        >
          <span className="rounded-full border border-[#dbe5e1] bg-white px-4 py-2 font-mono text-[12px] uppercase tracking-[0.1em] text-[#0c2230]">
            {s}
          </span>
          {i < stages.length - 1 && <span className="h-px w-5 bg-[#0f766e]/40" />}
        </motion.div>
      ))}
    </div>
  );
}
