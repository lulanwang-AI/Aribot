import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Plus } from "lucide-react";
import { Stagger } from "@/components/site/system";
import teamChetChea from "@assets/team-chet-chea.jpg";
import teamDanaNguyen from "@assets/team-dana-nguyen.jpg";
import teamBrittaDenman from "@assets/team-britta-denman.png";
import teamOsas from "@assets/team-osas.jpg";
import teamLulan from "@assets/Lulan_Heashot_1776200296631.png";
import teamMichaelStewart from "@assets/team-michael-stewart.png";
import teamDoherty from "@assets/team-doherty.jpg";
import teamCranshaw from "@assets/team-cranshaw.jpg";
import teamCollinsworth from "@assets/team-collinsworth.jpg";
import teamBlair from "@assets/team-blair.png";

export const TEAM = [
  {
    name: "Chet Chea, MD",
    title: "CEO & Co-Founder",
    bio: "Board-certified Infectious Disease specialist in Kentfield, CA. 21 years of clinical experience treating HIV/AIDS, sepsis, and complex infections. Graduate of Ross University School of Medicine.",
    image: teamChetChea,
    initials: "CC",
  },
  {
    name: "Dana Nguyen, JD",
    title: "COO & Co-Founder",
    bio: "Former IP attorney at Greenberg Traurig. Background in engineering and law, representing Fortune 500 companies.",
    image: teamDanaNguyen,
    initials: "DN",
  },
  {
    name: "Britta Denman, DO",
    title: "Medical Director",
    bio: "Infectious disease specialist, former Chief of Staff at Capital Medical Center. Founded Medica XXI nonprofit.",
    image: teamBrittaDenman,
    initials: "BD",
  },
  {
    name: "Osas Nosa-Idahosa, PharmD",
    title: "Clinical Pharmacist",
    bio: "Director of Pharmacy with expertise in pharmacokinetics, chemotherapy, critical care, and pain management.",
    image: teamOsas,
    initials: "ON",
  },
  {
    name: "Lulan Wang, Ph.D.",
    title: "AI Engineer",
    bio: "Ph.D. from UCLA with expertise in artificial intelligence and deep AI research, bringing engineering experience to clinical applications.",
    image: teamLulan,
    initials: "LW",
  },
  {
    name: "Michael Stewart, MD",
    title: "General Surgeon",
    bio: "Distinguished by clinical precision in diagnosis and patient-centered surgical strategies. Trained at Marshall University.",
    image: teamMichaelStewart,
    initials: "MS",
  },
  {
    name: "Deborah Doherty, MD",
    title: "Physical Medicine & Rehabilitation",
    bio: "Stanford-trained specialist in complex brain injury rehabilitation. Published authority in neurorehabilitation.",
    image: teamDoherty,
    initials: "DD",
  },
  {
    name: "John Cranshaw, MD",
    title: "Internal Medicine",
    bio: "Seasoned internist in San Francisco with nearly 30 years of experience. Trained at Harvard and Stanford.",
    image: teamCranshaw,
    initials: "JC",
  },
  {
    name: "Ken Collinsworth, MD",
    title: "Cardiologist",
    bio: "30+ years of cardiovascular expertise. Fellowship trained at Stanford and UCSF. Dedicated to comprehensive care.",
    image: teamCollinsworth,
    initials: "KC",
  },
  {
    name: "Donald Blair, MD",
    title: "Mentor & Advisor",
    bio: "Over 50 years practicing internal medicine and infectious disease. Mentor to CEO Dr. Chea during his fellowship.",
    image: teamBlair,
    initials: "DB",
  },
];

/** Team grid: portrait, name, role and a short bio for each person. */
export function TeamGrid() {
  return (
    <Stagger className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {TEAM.map((m) => (
        <div
          key={m.name}
          className="group flex h-full flex-col rounded-2xl border border-[#dbe5e1] bg-white p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#0f766e]/35 hover:shadow-[0_20px_50px_-30px_rgba(12,34,48,0.35)]"
          data-testid={`card-team-${m.initials.toLowerCase()}`}
        >
          <div className="aspect-square w-full overflow-hidden rounded-xl bg-[#f0f5f3]">
            <img
              src={m.image}
              alt={m.name}
              loading="lazy"
              className="h-full w-full object-cover grayscale-[35%] transition-all duration-500 group-hover:scale-[1.03] group-hover:grayscale-0"
            />
          </div>
          <h3 className="mt-4 text-[16px] font-semibold leading-snug text-[#0c2230]">{m.name}</h3>
          <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.12em] text-[#0f766e]">{m.title}</p>
          <p className="mt-3 text-[14px] leading-relaxed text-[#3d5561]">{m.bio}</p>
        </div>
      ))}
    </Stagger>
  );
}

/**
 * Answers are kept to what the platform does today, matching the security
 * page. Integration scope and onboarding time are agreed per customer.
 */
export const FAQS = [
  {
    q: "Is Ari HIPAA compliant?",
    a: "Yes. ARIbots operates a HIPAA compliance program and maintains SOC 2 compliance. In the product, a PHI guard screens every Ari request for identifiers before anything reaches the model, the audit log stores a hash of each question rather than its text, and every workspace route requires an authenticated session. The security page lists each control.",
  },
  {
    q: "What EHR systems does Ari work with?",
    a: "Ari EMR is our own longitudinal record and works with ARIbots AI and Ari AMR out of the box. Connections to an existing EHR, typically over FHIR or HL7 interfaces, are scoped with each customer during onboarding. Tell us which system you run and we will tell you plainly what is available.",
  },
  {
    q: "Does Ari learn from my patients?",
    a: "No. Ari does not train on patient records. Where a workspace allows it, Ari can remember verified clinical claims, and each entry is redacted a second time before it is stored. A memory write is abandoned entirely if too much of it had to be removed.",
  },
  {
    q: "Does Ari replace clinical judgment?",
    a: "No. Ari is designed to organize context, surface evidence, and support review. Care teams remain responsible for interpreting information and making decisions within their own clinical and operational processes.",
  },
  {
    q: "What specialties does Ari support?",
    a: "Ari answers questions across general and specialty medicine. Its deepest content today is in infectious disease and antimicrobial stewardship, the field our founding physicians practise in, which is why Ari AMR exists as its own workspace.",
  },
  {
    q: "How do I get started?",
    a: "Request a demo. A clinician on our team will walk you through the workspace that fits your service, discuss your institution's needs, and agree a pilot scope and timeline with you.",
  },
];

/** Accordion with height-animated answers. One item open at a time. */
export function FaqAccordion() {
  const [open, setOpen] = useState<number | null>(0);
  const reduce = useReducedMotion();
  return (
    <div className="mt-12 divide-y divide-[#dbe5e1] border-y border-[#dbe5e1]">
      {FAQS.map((f, i) => {
        const isOpen = open === i;
        return (
          <div key={f.q} data-testid={`faq-item-${i}`}>
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : i)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-6 py-6 text-left"
              data-testid={`button-faq-${i}`}
            >
              <span className="text-[17px] font-semibold text-[#0c2230]">{f.q}</span>
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-all duration-300 ${
                  isOpen ? "rotate-45 border-[#0f766e] bg-[#0f766e] text-white" : "border-[#c9d6d1] text-[#0f766e]"
                }`}
              >
                <Plus className="h-4 w-4" />
              </span>
            </button>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  key="answer"
                  initial={reduce ? false : { height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
                  transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <p className="max-w-3xl pb-6 text-[15px] leading-relaxed text-[#3d5561]">{f.a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
