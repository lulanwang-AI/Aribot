import { motion, useReducedMotion } from "framer-motion";
import { Frame } from "@/components/site/system";

function Rows({ rows }: { rows: { k: string; v: string; tone?: "teal" | "amber" }[] }) {
  const reduce = useReducedMotion();
  return (
    <ul className="divide-y divide-[#dbe5e1]">
      {rows.map((r, i) => (
        <motion.li
          key={r.k}
          className="flex items-center justify-between gap-4 px-5 py-3.5 text-[14px]"
          initial={reduce ? false : { opacity: 0, x: -10 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.45, delay: 0.15 + i * 0.08 }}
        >
          <span className="text-[#3d5561]">{r.k}</span>
          <span
            className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-[0.08em] ${
              r.tone === "amber" ? "bg-[#fdf6ec] text-[#b45309]" : "bg-[#e2f1ed] text-[#0f766e]"
            }`}
          >
            {r.v}
          </span>
        </motion.li>
      ))}
    </ul>
  );
}

/** Small, schematic visuals for each role. Content is descriptive, not data. */
export function RoleVisual({ role }: { role: "physician" | "pharmacy" | "care" | "leaders" }) {
  if (role === "physician") {
    return (
      <Frame label="ARIbots AI · capabilities">
        <Rows
          rows={[
            { k: "Clinical protocols", v: "ari mode" },
            { k: "Calculators", v: "ari mode" },
            { k: "ER triage", v: "er mode", tone: "amber" },
            { k: "Pharmacy", v: "ari mode" },
            { k: "Peer discussion", v: "community" },
          ]}
        />
      </Frame>
    );
  }
  if (role === "pharmacy") {
    return (
      <Frame label="Ari AMR · case review">
        <Rows
          rows={[
            { k: "Screen", v: "allergy + renal" },
            { k: "Start", v: "empiric regimen" },
            { k: "Antibiogram", v: "source shown" },
            { k: "Reassess", v: "de-escalate", tone: "amber" },
          ]}
        />
      </Frame>
    );
  }
  if (role === "care") {
    return (
      <Frame label="Ari EMR · encounter">
        <Rows
          rows={[
            { k: "Check in", v: "scheduled" },
            { k: "Chart review", v: "one screen" },
            { k: "SOAP note", v: "ari draft", tone: "amber" },
            { k: "Sign", v: "clinician" },
            { k: "Follow-up", v: "in-basket" },
          ]}
        />
      </Frame>
    );
  }
  return (
    <Frame label="platform · safeguards">
      <Rows
        rows={[
          { k: "PHI guard", v: "server-side" },
          { k: "Ari audit log", v: "hash only" },
          { k: "Sessions", v: "postgres" },
          { k: "Admin actions", v: "server-checked" },
          { k: "AI vendors", v: "one" },
        ]}
      />
    </Frame>
  );
}
