import { motion, useReducedMotion } from "framer-motion";
import { Frame } from "@/components/site/system";

/** Illustrative longitudinal record: encounters on a timeline, each feeding the next. */
const ENCOUNTERS = [
  { when: "Mar 04", kind: "Office visit", note: "New cough, 6 days. CXR ordered.", tag: "Order" },
  { when: "Mar 05", kind: "Result", note: "CXR: right lower lobe opacity.", tag: "In-basket" },
  { when: "Mar 05", kind: "Telehealth", note: "Ari-drafted SOAP note, signed.", tag: "Note" },
  { when: "Mar 19", kind: "Follow-up", note: "Resolved. Problem list updated.", tag: "Chart" },
];

export function EncounterTimeline() {
  const reduce = useReducedMotion();
  return (
    <Frame label="Patient record · illustrative">
      <div className="p-5 sm:p-6">
        <div className="flex items-center gap-3 border-b border-[#dbe5e1] pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#e2f1ed] font-mono text-[13px] text-[#0f766e]">JD</div>
          <div>
            <div className="text-[14px] font-semibold text-[#0c2230]">Demo patient</div>
            <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#6b8089]">2 problems · 3 meds · 1 allergy</div>
          </div>
        </div>
        <ol className="relative mt-5">
          <motion.span
            aria-hidden
            className="absolute bottom-3 left-[7px] top-2 w-px origin-top bg-[#0f766e]/30"
            initial={reduce ? false : { scaleY: 0 }}
            whileInView={{ scaleY: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 1.2, ease: [0.22, 1, 0.36, 1] }}
          />
          {ENCOUNTERS.map((e, i) => (
            <motion.li
              key={i}
              className="relative grid grid-cols-[16px_1fr] gap-4 pb-5 last:pb-0"
              initial={reduce ? false : { opacity: 0, x: 12 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.3 + i * 0.15 }}
            >
              <span className="relative z-10 mt-1.5 h-[15px] w-[15px] rounded-full border-2 border-[#0f766e] bg-white" />
              <div className="rounded-xl border border-[#dbe5e1] bg-[#fafbf9] px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[13px] font-semibold text-[#0c2230]">{e.kind}</span>
                  <span className="font-mono text-[11px] text-[#6b8089]">{e.when}</span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-3">
                  <span className="text-[13px] text-[#3d5561]">{e.note}</span>
                  <span className="shrink-0 rounded-full bg-[#e2f1ed] px-2 py-0.5 text-[10px] font-semibold text-[#0f766e]">{e.tag}</span>
                </div>
              </div>
            </motion.li>
          ))}
        </ol>
      </div>
    </Frame>
  );
}

/** A SOAP note with one section flagged for clinician input. */
export function SoapNoteVisual() {
  const rows = [
    { k: "S", v: "Cough for 6 days, low-grade fever, no haemoptysis." },
    { k: "O", v: "T 38.1 °C, RR 20, SpO₂ 95% RA. Crackles right base." },
    { k: "A", v: "Clinician input needed", flag: true },
    { k: "P", v: "CXR, CBC. Review in 48 h or sooner if worse." },
  ];
  return (
    <Frame label="Encounter note · Ari draft">
      <div className="space-y-2.5 p-5 sm:p-6">
        {rows.map((r) => (
          <div key={r.k} className={`grid grid-cols-[2rem_1fr] gap-3 rounded-lg px-3 py-2.5 ${r.flag ? "border border-dashed border-[#b45309]/50 bg-[#fdf6ec]" : "bg-[#fafbf9]"}`}>
            <span className={`font-mono text-[13px] font-medium ${r.flag ? "text-[#b45309]" : "text-[#0f766e]"}`}>{r.k}</span>
            <span className={`text-[13px] ${r.flag ? "font-medium text-[#b45309]" : "text-[#3d5561]"}`}>{r.v}</span>
          </div>
        ))}
        <div className="flex items-center justify-between pt-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#6b8089]">Unsigned draft</span>
          <span className="rounded-full bg-[#0c2230] px-3 py-1 text-[12px] font-semibold text-white">Review and sign</span>
        </div>
      </div>
    </Frame>
  );
}
