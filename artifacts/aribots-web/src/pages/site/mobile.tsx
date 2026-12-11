import type { MouseEvent, ReactNode } from "react";
import { Globe, KeyRound, QrCode, Smartphone } from "lucide-react";
import { SiteLayout } from "@/components/site/SiteLayout";
import {
  ButtonLink,
  CardGrid,
  CtaBand,
  PageHero,
  Section,
  SectionHeader,
  Stagger,
  Steps,
  TextLink,
  BlendBand,
  PhotoBand,
} from "@/components/site/system";
import { PhoneTrio } from "@/components/site/visuals/mobile";

type MobileAppStatus = "available" | "in-development";

/**
 * The mobile apps and where to try them. Each app is published under its own
 * path on this domain: the path shows an Expo Go QR code, and `/web/` below it
 * is the same app built for the browser.
 */
const MOBILE_APPS: {
  name: string;
  productHref: string;
  summary: string;
  features: string[];
  status: MobileAppStatus;
  expoGoPath?: string;
  webPreview?: string;
  demo: string;
}[] = [
  {
    name: "ARIbots mobile",
    productHref: "/products/aribots",
    summary: "Ari in your pocket: ask, dictate, read aloud, and keep up with triage cases, news, groups, events and messages.",
    features: ["Ari chat with Ari and ER modes", "Voice dictation and read-aloud", "Triage cases, news, groups and events", "Clinical workflow: pre-charting, consult, SOAP, summary"],
    status: "available",
    expoGoPath: "/aribots-mobile/",
    webPreview: "/aribots-mobile/web/",
    demo: "doctor@aribots.local / demo",
  },
  {
    name: "Ari AMR mobile",
    productHref: "/products/ari-amr",
    summary: "The stewardship worklist for the ward round: cases due for review, the antibiogram and the formulary without going back to a desk.",
    features: ["Dashboard, coverage alerts and review worklist", "Case intake with ranked empiric regimens", "48 to 72 hour review with culture entry and decision", "Antibiogram by region, formulary monographs, syndrome guidance, Ask Ari"],
    status: "available",
    expoGoPath: "/amr-mobile/",
    webPreview: "/amr-mobile/web/",
    demo: "demo@aribots.local / demo",
  },
  {
    name: "Ari EMR mobile",
    productHref: "/products/ari-emr",
    summary: "The chart, the schedule and the in-basket on a phone, with Ari drafting notes from what you dictate between rooms.",
    features: ["Today's schedule and open encounters", "Patient charts: problems, medications, allergies, vitals, notes", "Ari-drafted SOAP notes from the chart or your dictation, edit and sign", "In-basket triage and chart Q&A, differentials, text rewriting"],
    status: "available",
    expoGoPath: "/emr-mobile/",
    webPreview: "/emr-mobile/web/",
    demo: "demo@aribots.local / demo",
  },
];

const PLATFORM_FACTS = [
  { icon: Smartphone, title: "iOS and Android", body: "Native apps built with Expo, one codebase per workspace." },
  { icon: QrCode, title: "Expo Go test builds", body: "Scan a QR code to run the current build without an app-store release." },
  { icon: Globe, title: "Web previews on this domain", body: "Every app also ships as a browser build for the quickest check." },
  { icon: KeyRound, title: "Same sign-in as the web", body: "One account and one dataset across phone and desk." },
];

const TEST_STEPS = [
  { title: "Open the web preview", body: "Each app also ships as a web build on this domain, so the fastest check is to open its web preview in your phone's or laptop's browser." },
  { title: "Install Expo Go", body: "For the native experience install Expo Go from the App Store or Google Play. It runs these builds without an app-store release." },
  { title: "Scan the QR code", body: "Open the app's Expo Go page on this domain and scan its QR code with your phone's camera. Expo Go downloads the current build and starts it. No Expo account is needed." },
  { title: "Sign in with the demo account", body: "Use the demo credentials shown on each sign-in screen. The data is the same demo dataset the web workspaces use, so a case or note made on the phone appears at the desk." },
];

function slug(s: string) {
  return s.toLowerCase().replace(/\s+/g, "-");
}

function StatusBadge({ status }: { status: MobileAppStatus }) {
  return status === "available" ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e2f1ed] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#0f766e]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#0f766e]" />
      Available to test
    </span>
  ) : (
    <span className="inline-flex items-center rounded-full bg-[#fdf6ec] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#b45309]">In development</span>
  );
}

function SmallLink({ href, children, primary, testId }: { href: string; children: ReactNode; primary?: boolean; testId: string }) {
  return (
    <a
      href={href}
      className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold transition-colors ${
        primary ? "bg-[#0f766e] text-white hover:bg-[#0b5d57]" : "border border-[#c9d6d1] text-[#0c2230] hover:border-[#0c2230]/40"
      }`}
      data-testid={testId}
    >
      {children}
    </a>
  );
}

function AppCard({ app }: { app: (typeof MOBILE_APPS)[number] }) {
  return (
    <div className="flex h-full flex-col rounded-2xl border border-[#dbe5e1] bg-white p-6 md:p-7" data-testid={`mobile-app-${slug(app.name)}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e2f1ed] text-[#0f766e]">
          <Smartphone className="h-5 w-5" />
        </div>
        <StatusBadge status={app.status} />
      </div>
      <h3 className="mt-5 text-[18px] font-semibold text-[#0c2230]">{app.name}</h3>
      <p className="mt-2 text-[15px] leading-relaxed text-[#3d5561]">{app.summary}</p>
      <ul className="mt-5 space-y-2 border-t border-[#dbe5e1] pt-5">
        {app.features.map((f) => (
          <li key={f} className="flex gap-3 text-[14px] leading-relaxed text-[#3d5561]">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0f766e]" />
            {f}
          </li>
        ))}
      </ul>
      <p className="mt-5 rounded-lg bg-[#f0f5f3] px-3 py-2 font-mono text-[12px] text-[#3d5561]">
        Demo sign-in · <span className="text-[#0c2230]">{app.demo}</span>
      </p>
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-6">
        {app.webPreview ? (
          <SmallLink href={app.webPreview} primary testId={`link-mobile-preview-${slug(app.name)}`}>
            <Globe className="h-4 w-4" /> Open web preview
          </SmallLink>
        ) : (
          <span className="inline-flex items-center gap-2 rounded-full border border-[#dbe5e1] px-4 py-2 text-[13px] text-[#6b8089]">
            <QrCode className="h-4 w-4" /> Preview coming with the next release
          </span>
        )}
        {app.expoGoPath && (
          <SmallLink href={app.expoGoPath} testId={`link-mobile-expo-${slug(app.name)}`}>
            <QrCode className="h-4 w-4" /> Expo Go QR code
          </SmallLink>
        )}
      </div>
      <div className="mt-4">
        <TextLink href={app.productHref}>About the workspace</TextLink>
      </div>
    </div>
  );
}

export default function MobilePage() {
  const scrollToTesting = (e: MouseEvent) => {
    e.preventDefault();
    document.getElementById("how-to-test")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <SiteLayout
      title="Mobile apps | ARIbots"
      description="ARIbots mobile apps for iOS and Android: Ari chat with voice, triage and news, the stewardship worklist and the EMR chart, testable in Expo Go or as web previews."
    >
      <PageHero
        kicker="Mobile · iOS, Android and web"
        title="The same clinical system, in your pocket."
        lede="Native apps for iOS and Android built with Expo, matched to the web workspaces and signed in to the same account and data. Every app can be tested on a phone before it reaches an app store."
        actions={
          <>
            <ButtonLink href="/amr-mobile/web/" external arrow testId="link-mobile-hero-preview">Try the Ari AMR web preview</ButtonLink>
            <a
              href="#how-to-test"
              onClick={scrollToTesting}
              className="inline-flex items-center justify-center gap-2 rounded-full border border-[#c9d6d1] bg-white/70 px-6 py-3 text-[15px] font-semibold text-[#0c2230] transition-all duration-200 hover:border-[#0c2230]/40 hover:bg-white"
              data-testid="link-mobile-hero-how"
            >
              How to test on a phone
            </a>
          </>
        }
        meta={["Three apps", "One account", "Same demo dataset"]}
        aside={<PhoneTrio />}
      />

      <PhotoBand photos={[{ name: "corridor-tablet", alt: "A doctor in scrubs using a tablet in a hospital corridor", label: "Tablet" }, { name: "rounds-phone", alt: "A doctor checking a smartphone in a hospital corridor", label: "Phone" }]} />

      <Section id="apps" tone="tint">
        <SectionHeader
          index="01"
          kicker="Three apps"
          title="One app per workspace, the same account across all of them"
          lede="Each mobile app is matched to its web workspace and talks to the same API and database, so a case started on the ward is the same case at the desk."
        />
        <Stagger className="mt-12 grid gap-5 lg:grid-cols-3">
          {MOBILE_APPS.map((app) => (
            <AppCard key={app.name} app={app} />
          ))}
        </Stagger>
      </Section>

      <BlendBand
        side="left"
        tone="tint"
        photo={{ name: "tablet-closeup", alt: "A clinician holding a tablet beside a stethoscope" }}
        kicker="On the move"
        title="The same answers, from the corridor."
        body="All three workspaces run on iOS, Android and the web, with the same safeguards as the desktop apps."
      />

      <Section id="platform">
        <SectionHeader
          index="02"
          kicker="Built once, tested anywhere"
          title="No app-store wait to try a build"
          lede="Test builds run in Expo Go on a real phone, and the same code runs in a browser on this domain."
        />
        <CardGrid items={PLATFORM_FACTS} columns={4} />
      </Section>

      <Section id="how-to-test" tone="tint" width="narrow">
        <SectionHeader
          index="03"
          kicker="Testing"
          title="How to test a build on your phone"
          lede="Four steps, about two minutes, no account beyond the demo sign-in."
        />
        <Steps steps={TEST_STEPS} />
      </Section>

      <CtaBand
        title="Want the apps on your hospital's devices?"
        body="Tell us which workspace your team needs on mobile first. We can walk you through a test build on a call."
        primary={{ label: "Request a demo", href: "/request-demo", testId: "link-mobile-cta-demo" }}
        secondary={{ label: "Platform overview", href: "/platform", testId: "link-mobile-cta-platform" }}
      />
    </SiteLayout>
  );
}
