import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { ChevronDown, Mail, Menu, Phone, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { ScrollProgress } from "./system";
import aribotLogoPath from "@assets/aribot-mark-primary-1024_1777274279204.png";
import { ComplianceBadges } from "./ComplianceBadges";

export const CONTACT_URL = "https://www.aribots.com/contact-8";
export const CONTACT_PHONE = { display: "415.228.9933", href: "tel:4152289933" };
export const CONTACT_EMAIL = "info@aribots.com";

export const PRODUCT_LINKS = [
  { label: "ARIbots AI", href: "/products/aribots", blurb: "Clinical intelligence and the physician community" },
  { label: "Ari AMR", href: "/products/ari-amr", blurb: "Antimicrobial stewardship workspace" },
  { label: "Ari EMR", href: "/products/ari-emr", blurb: "The longitudinal patient record" },
] as const;

/** Top-level navigation. Groups open as menus; plain entries are links. */
export const NAV_GROUPS = [
  {
    label: "Products",
    items: [
      ...PRODUCT_LINKS,
      { label: "Mobile apps", href: "/mobile", blurb: "All three workspaces on iOS, Android and the web" },
      { label: "Platform overview", href: "/platform", blurb: "How the three workspaces share one system" },
      { label: "Integrations", href: "/integrations", blurb: "EHRs, labs and clinical tools Ari connects to" },
    ],
  },
  {
    label: "Approach",
    items: [
      { label: "How Ari works", href: "/how-it-works", blurb: "From a clinical question to a cited answer" },
      { label: "Science & evidence", href: "/science", blurb: "Our methods, evaluation and limits" },
      { label: "Why stewardship", href: "/stewardship", blurb: "The antimicrobial resistance problem, in numbers" },
      { label: "Security & privacy", href: "/security", blurb: "How clinical data is protected" },
    ],
  },
] as const;

const PRIMARY_LINKS = [
  { label: "Solutions", href: "/solutions" },
  { label: "Whitepaper", href: "/whitepaper" },
  { label: "About", href: "/about" },
] as const;

const SOCIAL_LINKS = [
  { href: "https://www.facebook.com/aribots", label: "Facebook", path: "M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" },
  { href: "https://www.twitter.com/aribots", label: "Twitter / X", path: "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" },
  { href: "https://www.linkedin.com/company/aribots", label: "LinkedIn", path: "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" },
  { href: "https://www.instagram.com/aribots", label: "Instagram", path: "M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" },
] as const;

/** Sets the document title and description for a public page. */
export function usePageMeta(title: string, description: string) {
  useEffect(() => {
    document.title = title;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "description";
      document.head.appendChild(meta);
    }
    meta.content = description;
    document.querySelector<HTMLMetaElement>('meta[property="og:description"]')?.setAttribute("content", description);
  }, [title, description]);
}

function isActive(location: string, href: string) {
  return location === href || location.startsWith(`${href}/`);
}

type NavItem = { label: string; href: string; blurb?: string };

function NavMenu({ label, items, location }: { label: string; items: readonly NavItem[]; location: string }) {
  const [open, setOpen] = useState(false);
  const active = items.some((i) => isActive(location, i.href));
  useEffect(() => setOpen(false), [location]);
  return (
    <div className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`inline-flex items-center gap-1 rounded-full px-3 py-2 text-[14px] transition-colors ${active ? "font-semibold text-[#0c2230]" : "text-[#3d5561] hover:text-[#0c2230]"}`}
        data-testid={`link-nav-${label.toLowerCase()}`}
      >
        {label}
        <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.18 }}
            className="absolute left-1/2 top-full -translate-x-1/2 pt-2"
            data-testid={`menu-${label.toLowerCase()}`}
          >
            <div className="w-[22rem] rounded-2xl border border-[#dbe5e1] bg-white p-2 shadow-[0_24px_60px_-28px_rgba(12,34,48,0.4)]">
              {items.map((p) => (
                <Link
                  key={p.href}
                  href={p.href}
                  className={`block rounded-xl px-4 py-3 transition-colors hover:bg-[#f0f5f3] ${isActive(location, p.href) ? "bg-[#f0f5f3]" : ""}`}
                  data-testid={`link-nav-${p.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                >
                  <div className="text-[14px] font-semibold text-[#0c2230]">{p.label}</div>
                  {p.blurb && <div className="mt-0.5 text-[13px] text-[#6b8089]">{p.blurb}</div>}
                </Link>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function SiteHeader({ loginHref = "/sign-in" }: { loginHref?: string }) {
  const [location] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => setMobileOpen(false), [location]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const flatClass = (active: boolean) =>
    `rounded-full px-3 py-2 text-[14px] transition-colors ${active ? "font-semibold text-[#0c2230]" : "text-[#3d5561] hover:text-[#0c2230]"}`;

  return (
    <nav
      className={`fixed left-0 right-0 top-0 z-50 border-b backdrop-blur-xl transition-colors duration-300 ${
        scrolled || mobileOpen ? "border-[#dbe5e1] bg-[#fafbf9]/90" : "border-transparent bg-[#fafbf9]/60"
      }`}
      data-testid="site-header"
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5" data-testid="link-navbar-logo">
          <img src={aribotLogoPath} alt="ARIbots" className="h-8 w-8 rounded object-contain" />
          <span className="font-semibold tracking-tight text-[#0c2230]">ARIbots</span>
        </Link>

        <div className="hidden items-center gap-1 lg:flex">
          {NAV_GROUPS.map((g) => (
            <NavMenu key={g.label} label={g.label} items={g.items} location={location} />
          ))}
          {PRIMARY_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={flatClass(isActive(location, l.href))} data-testid={`link-nav-${l.label.toLowerCase()}`}>
              {l.label}
            </Link>
          ))}
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          <Link href={loginHref} className={flatClass(false)} data-testid="link-nav-login">
            Sign in
          </Link>
          <Link
            href="/request-demo"
            className="rounded-full bg-[#0c2230] px-5 py-2 text-[14px] font-semibold text-white transition-colors hover:bg-[#0f766e]"
            data-testid="link-nav-request-demo"
          >
            Request a demo
          </Link>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <Link
            href="/request-demo"
            className="rounded-full bg-[#0c2230] px-4 py-1.5 text-xs font-semibold text-white"
            data-testid="link-mobile-request-demo"
          >
            Request demo
          </Link>
          <button
            type="button"
            className="p-2 text-[#0c2230]"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            data-testid="button-mobile-menu"
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-[#dbe5e1] bg-[#fafbf9] px-5 lg:hidden"
            data-testid="menu-mobile"
          >
            {NAV_GROUPS.map((g) => (
              <div key={g.label} className="border-b border-[#dbe5e1] py-3">
                <p className="pb-1 font-mono text-[11px] uppercase tracking-[0.14em] text-[#6b8089]">{g.label}</p>
                {g.items.map((p) => (
                  <Link
                    key={p.href}
                    href={p.href}
                    className="block py-2 text-[15px] text-[#0c2230]"
                    data-testid={`link-mobile-${p.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                  >
                    {p.label}
                  </Link>
                ))}
              </div>
            ))}
            <div className="py-3">
              {PRIMARY_LINKS.map((l) => (
                <Link key={l.href} href={l.href} className="block py-2 text-[15px] text-[#0c2230]" data-testid={`link-mobile-${l.label.toLowerCase()}`}>
                  {l.label}
                </Link>
              ))}
              <Link href={loginHref} className="block py-2 text-[15px] text-[#0c2230]" data-testid="link-mobile-login">
                Sign in
              </Link>
              <a href={CONTACT_URL} target="_blank" rel="noopener noreferrer" className="block py-2 text-[15px] text-[#0c2230]" data-testid="link-mobile-contact">
                Contact
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}

const FOOTER_COLUMNS = [
  {
    title: "Products",
    links: [...PRODUCT_LINKS, { label: "Mobile apps", href: "/mobile" }, { label: "Platform overview", href: "/platform" }],
  },
  {
    title: "Approach",
    links: [
      { label: "How Ari works", href: "/how-it-works" },
      { label: "Science & evidence", href: "/science" },
      { label: "Why stewardship", href: "/stewardship" },
      { label: "Solutions by role", href: "/solutions" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About & team", href: "/about" },
      { label: "Security & compliance", href: "/security" },
      { label: "Whitepaper", href: "/whitepaper" },
      { label: "Request a demo", href: "/request-demo" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="bg-[#0b1e28] pb-10 pt-16 text-white" data-testid="site-footer">
      <div className="mx-auto max-w-6xl px-5 sm:px-6 lg:px-8">
        <div className="grid gap-12 md:grid-cols-[1.3fr_repeat(3,1fr)]">
          <div>
            <div className="flex items-center gap-2.5">
              <img src={aribotLogoPath} alt="ARIbots" className="h-8 w-8 rounded object-contain" />
              <span className="text-lg font-semibold">ARIbots</span>
            </div>
            <p className="mt-4 max-w-xs text-[14px] leading-relaxed text-white/55">
              Clinical intelligence, antimicrobial stewardship and the patient record, connected and built with physicians.
            </p>
            <ul className="mt-6 space-y-2 text-[14px] text-white/60">
              <li className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-[#7dd3c8]" />
                <a href={CONTACT_PHONE.href} className="hover:text-white">{CONTACT_PHONE.display}</a>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-[#7dd3c8]" />
                <a href={`mailto:${CONTACT_EMAIL}`} className="hover:text-white">{CONTACT_EMAIL}</a>
              </li>
            </ul>
            <div className="mt-6 flex items-center gap-2">
              {SOCIAL_LINKS.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  className="group flex h-8 w-8 items-center justify-center rounded-full border border-white/15 transition-colors hover:border-[#7dd3c8]/60"
                  data-testid={`link-social-${s.label.toLowerCase().split(" ")[0]}`}
                >
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-white/50 transition-colors group-hover:fill-[#7dd3c8]">
                    <path d={s.path} />
                  </svg>
                </a>
              ))}
            </div>
          </div>

          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title}>
              <h4 className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/45">{col.title}</h4>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="text-[14px] text-white/70 transition-colors hover:text-white"
                      data-testid={`link-footer-${item.href.replace(/\//g, "-").slice(1)}`}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-14 flex flex-col gap-4 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[13px] text-white/40">© {new Date().getFullYear()} ARIbots. Clinical decision support for licensed professionals. Not a substitute for clinical judgement.</p>
          <Link href="/security" className="text-white/60 transition-colors hover:text-white" data-testid="link-footer-compliance">
            <ComplianceBadges size="sm" />
          </Link>
        </div>
      </div>
    </footer>
  );
}

/** Kept for call sites that still pass a theme; every public page now shares one shell. */
export type SiteTheme = "landing" | "dark" | "amr";

/**
 * Shell for every public page: fixed header, reading-progress bar, footer,
 * page metadata, and scroll-to-top on navigation.
 */
export function SiteLayout({
  title,
  description,
  loginHref,
  children,
}: {
  title: string;
  description: string;
  theme?: SiteTheme;
  loginHref?: string;
  children: ReactNode;
}) {
  const [location] = useLocation();
  usePageMeta(title, description);

  useEffect(() => {
    const id = window.location.hash.slice(1);
    const frame = requestAnimationFrame(() => {
      if (id && document.getElementById(id)) {
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        window.scrollTo({ top: 0, behavior: "auto" });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [location]);

  return (
    <div className="site-shell min-h-screen">
      <SiteHeader loginHref={loginHref} />
      <ScrollProgress />
      <main className="pt-16">{children}</main>
      <SiteFooter />
    </div>
  );
}
