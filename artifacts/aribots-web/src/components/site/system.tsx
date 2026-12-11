import { Children, useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { Link } from "wouter";
import { motion, useInView, useReducedMotion, useScroll, useSpring, useTransform, type Variants } from "framer-motion";
import { ArrowRight, ArrowUpRight } from "lucide-react";

/**
 * The public site's single design system. Every marketing page is composed
 * from these pieces so that type, colour, spacing and motion stay the same
 * from one page to the next.
 *
 * Palette (also in index.css as .site-shell tokens):
 *   ink      #0c2230  headings and primary text
 *   body     #3d5561  paragraph text
 *   muted    #6b8089  captions, metadata
 *   paper    #fafbf9  default section background
 *   tint     #f0f5f3  alternate section background
 *   line     #dbe5e1  hairlines and card borders
 *   accent   #0f766e  links, buttons, data marks (hover #0b5d57)
 *   soft     #e2f1ed  accent wash
 *   deep     #0b1e28  dark statement bands and the footer
 *   signal   #b45309  the one warm colour, for warnings and highlights
 *
 * Type: Source Serif 4 for display headings (font-display), Manrope for
 * text, DM Mono for kickers, labels and numbers (font-mono).
 */

const EASE = [0.22, 1, 0.36, 1] as const;

/* ------------------------------------------------------------------ motion */

/** Fades and lifts its child into place the first time it scrolls into view. */
export function Reveal({
  children,
  delay = 0,
  y = 24,
  className,
  as = "div",
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
  as?: "div" | "li" | "section" | "span";
}) {
  const reduce = useReducedMotion();
  const Comp = motion[as];
  return (
    <Comp
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ duration: 0.7, ease: EASE, delay }}
    >
      {children}
    </Comp>
  );
}

const staggerParent: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
};
const staggerChild: Variants = {
  hidden: { opacity: 0, y: 22 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
};

/** A grid or list whose direct children enter one after another. */
export function Stagger({ children, className, as = "div" }: { children: ReactNode; className?: string; as?: "div" | "ul" | "ol" }) {
  const reduce = useReducedMotion();
  const Comp = motion[as];
  const Item = as === "div" ? motion.div : motion.li;
  return (
    <Comp
      className={className}
      variants={staggerParent}
      initial={reduce ? false : "hidden"}
      whileInView="show"
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
    >
      {Children.map(children, (child) => (child == null ? null : <Item variants={staggerChild} className="h-full">{child}</Item>))}
    </Comp>
  );
}

/** Thin accent bar across the top of the viewport that tracks reading progress. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, mass: 0.3 });
  return (
    <motion.div
      aria-hidden
      className="fixed left-0 right-0 top-16 z-40 h-[2px] origin-left bg-[#0f766e]"
      style={{ scaleX }}
    />
  );
}

/** Counts up to `value` once visible. Non-numeric values render as given. */
export function CountUp({ value, decimals = 0, prefix = "", suffix = "" }: { value: number; decimals?: number; prefix?: string; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  useEffect(() => {
    if (!inView || reduce) {
      if (reduce) setShown(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const duration = 1400;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setShown(value * (1 - Math.pow(1 - t, 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, reduce, value]);
  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {shown.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
      {suffix}
    </span>
  );
}

/* ---------------------------------------------------------------- actions */

const BTN_BASE =
  "group inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-[15px] font-semibold transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f766e]";
const BTN_VARIANTS = {
  primary: "bg-[#0f766e] text-white shadow-[0_1px_0_rgba(255,255,255,.15)_inset,0_8px_24px_-12px_rgba(15,118,110,.7)] hover:bg-[#0b5d57]",
  secondary: "border border-[#c9d6d1] bg-white/70 text-[#0c2230] hover:border-[#0c2230]/40 hover:bg-white",
  light: "bg-white text-[#0b1e28] hover:bg-[#e2f1ed]",
  ghost: "border border-white/25 text-white hover:border-white/50 hover:bg-white/5",
} as const;
export type ButtonVariant = keyof typeof BTN_VARIANTS;

/** Button-styled link. `external` renders a plain anchor (full navigation or new tab). */
export function ButtonLink({
  href,
  children,
  variant = "primary",
  external = false,
  newTab = false,
  arrow = false,
  testId,
}: {
  href: string;
  children: ReactNode;
  variant?: ButtonVariant;
  external?: boolean;
  newTab?: boolean;
  arrow?: boolean;
  testId?: string;
}) {
  const className = `${BTN_BASE} ${BTN_VARIANTS[variant]}`;
  const inner = (
    <>
      {children}
      {arrow && <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />}
    </>
  );
  if (external || newTab) {
    return (
      <a href={href} className={className} data-testid={testId} {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
        {inner}
      </a>
    );
  }
  return (
    <Link href={href} className={className} data-testid={testId}>
      {inner}
    </Link>
  );
}

/** Inline text link with an arrow, for "Read more" style moves. */
export function TextLink({ href, children, testId, tone = "light" }: { href: string; children: ReactNode; testId?: string; tone?: "light" | "dark" }) {
  return (
    <Link
      href={href}
      className={`group inline-flex items-center gap-1.5 text-sm font-semibold ${tone === "dark" ? "text-[#7dd3c8]" : "text-[#0f766e]"}`}
      data-testid={testId}
    >
      <span className="bg-[linear-gradient(currentColor,currentColor)] bg-[length:0%_1px] bg-left-bottom bg-no-repeat pb-0.5 transition-[background-size] duration-300 group-hover:bg-[length:100%_1px]">
        {children}
      </span>
      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
    </Link>
  );
}

/* ---------------------------------------------------------------- layout */

export type Tone = "paper" | "tint" | "deep";
const TONE_CLASS: Record<Tone, string> = {
  paper: "bg-[#fafbf9] text-[#0c2230]",
  tint: "bg-[#f0f5f3] text-[#0c2230]",
  deep: "bg-[#0b1e28] text-white",
};

/** Page container. Every section on every page goes through this. */
export function Section({
  id,
  tone = "paper",
  children,
  width = "wide",
  className = "",
  border = true,
  photo,
}: {
  id?: string;
  tone?: Tone;
  children: ReactNode;
  width?: "wide" | "narrow" | "text";
  className?: string;
  border?: boolean;
  /** Deep sections only: a photograph behind the content, blended into the band. */
  photo?: { name: PhotoName; alt: string; blend?: "left" | "center" };
}) {
  const max = width === "wide" ? "max-w-6xl" : width === "narrow" ? "max-w-4xl" : "max-w-3xl";
  return (
    <section
      id={id}
      data-tone={tone}
      className={`relative overflow-hidden py-20 md:py-28 ${TONE_CLASS[tone]} ${border && tone !== "deep" ? "border-t border-[#dbe5e1]" : ""} ${className}`}
    >
      {tone === "deep" && (photo ? <PhotoLayer {...photo} /> : <DeepBackdrop />)}
      <div className={`relative mx-auto w-full ${max} px-5 sm:px-6 lg:px-8`}>{children}</div>
    </section>
  );
}

/**
 * Full-bleed photograph behind a deep section. "left" keeps the left of the
 * band solid for text and lets the photo show through on the right;
 * "center" dims the whole photo evenly for centred statements.
 */
function PhotoLayer({ name, alt, blend = "left" }: { name: PhotoName; alt: string; blend?: "left" | "center" }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["-6%", "6%"]);
  return (
    <div ref={ref} aria-hidden={false} className="pointer-events-none absolute inset-0 overflow-hidden" data-testid={`backdrop-${name}`}>
      <motion.img
        src={photoSrc(name)}
        srcSet={`${photoSrc(name, 800)} 800w, ${photoSrc(name, 1600)} 1600w`}
        sizes="100vw"
        alt={alt}
        loading="lazy"
        decoding="async"
        className="absolute inset-x-0 -top-[8%] h-[116%] w-full object-cover"
        style={reduce ? undefined : { y }}
      />
      {blend === "center" ? (
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(11,30,40,0.72),rgba(11,30,40,0.9))]" />
      ) : (
        <>
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(11,30,40,0.78),rgba(11,30,40,0.94))] md:hidden" />
          <div className="absolute inset-0 hidden bg-[linear-gradient(90deg,#0b1e28_0%,#0b1e28_34%,rgba(11,30,40,0.82)_52%,rgba(11,30,40,0.35)_78%,rgba(11,30,40,0.2)_100%)] md:block" />
        </>
      )}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(45,212,191,0.14),transparent_55%)]" />
    </div>
  );
}

function DeepBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(45,212,191,0.12),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(180,83,9,0.08),transparent_50%)]" />
      <div className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(rgba(255,255,255,.6)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.6)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
    </div>
  );
}

/** Mono label used above headings: "01 · Evidence". */
export function Kicker({ index, children, tone = "light" }: { index?: string; children: ReactNode; tone?: "light" | "dark" }) {
  return (
    <div className={`flex items-center gap-3 font-mono text-[12px] uppercase tracking-[0.16em] ${tone === "dark" ? "text-[#7dd3c8]" : "text-[#0f766e]"}`}>
      {index && (
        <>
          <span className="tabular-nums">{index}</span>
          <span className={`h-px w-6 ${tone === "dark" ? "bg-[#7dd3c8]/50" : "bg-[#0f766e]/40"}`} />
        </>
      )}
      <span>{children}</span>
    </div>
  );
}

/** Heading block used at the top of every section. */
export function SectionHeader({
  index,
  kicker,
  title,
  lede,
  align = "left",
  tone,
  action,
}: {
  index?: string;
  kicker?: string;
  title: ReactNode;
  lede?: ReactNode;
  align?: "left" | "center";
  tone?: "light" | "dark";
  action?: ReactNode;
}) {
  const dark = tone === "dark";
  const centered = align === "center";
  return (
    <Reveal className={`${centered ? "mx-auto max-w-3xl text-center" : "grid gap-6 md:grid-cols-[1fr_auto] md:items-end"}`}>
      <div className={centered ? "" : "max-w-3xl"}>
        {kicker && (
          <div className={centered ? "flex justify-center" : ""}>
            <Kicker index={index} tone={dark ? "dark" : "light"}>{kicker}</Kicker>
          </div>
        )}
        <h2 className={`mt-4 font-display text-[2rem] font-medium leading-[1.12] tracking-[-0.02em] md:text-[2.75rem] ${dark ? "text-white" : "text-[#0c2230]"}`}>
          {title}
        </h2>
        {lede && <p className={`mt-5 text-[17px] leading-relaxed ${dark ? "text-white/65" : "text-[#3d5561]"} ${centered ? "mx-auto max-w-2xl" : "max-w-2xl"}`}>{lede}</p>}
      </div>
      {action && !centered && <div className="md:pb-1">{action}</div>}
    </Reveal>
  );
}

/* ------------------------------------------------------------------- hero */

/**
 * The opening band of every page. Light paper with a faint measurement grid
 * and a slow-moving accent glow, a serif headline, and an optional visual.
 */
export function PageHero({
  kicker,
  title,
  lede,
  actions,
  aside,
  meta,
}: {
  kicker: string;
  title: ReactNode;
  lede: ReactNode;
  actions?: ReactNode;
  aside?: ReactNode;
  meta?: string[];
}) {
  const reduce = useReducedMotion();
  return (
    <section id="hero" className="relative overflow-hidden bg-[#fafbf9] pb-16 pt-14 md:pb-24 md:pt-20" data-testid="page-hero">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 opacity-[0.5] [background-image:linear-gradient(#dbe5e1_1px,transparent_1px),linear-gradient(90deg,#dbe5e1_1px,transparent_1px)] [background-size:48px_48px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,black,transparent)]" />
        <motion.div
          className="absolute -right-32 -top-40 h-[34rem] w-[34rem] rounded-full bg-[radial-gradient(circle,rgba(20,184,166,0.20),transparent_65%)] blur-2xl"
          animate={reduce ? undefined : { x: [0, -40, 0], y: [0, 30, 0] }}
          transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute -left-40 top-40 h-[26rem] w-[26rem] rounded-full bg-[radial-gradient(circle,rgba(180,83,9,0.08),transparent_65%)] blur-2xl"
          animate={reduce ? undefined : { x: [0, 30, 0], y: [0, -20, 0] }}
          transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>
      <div className={`relative mx-auto w-full max-w-6xl px-5 sm:px-6 lg:px-8 ${aside ? "grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center" : ""}`}>
        <div className={aside ? "" : "max-w-3xl"}>
          <Reveal y={12}>
            <Kicker>{kicker}</Kicker>
          </Reveal>
          <Reveal delay={0.06}>
            <h1
              className="mt-5 font-display text-[2.6rem] font-medium leading-[1.04] tracking-[-0.025em] text-[#0c2230] sm:text-[3.4rem] lg:text-[4rem]"
              data-testid="text-page-title"
            >
              {title}
            </h1>
          </Reveal>
          <Reveal delay={0.14}>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-[#3d5561] md:text-[19px]" data-testid="text-page-lede">
              {lede}
            </p>
          </Reveal>
          {actions && (
            <Reveal delay={0.22}>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">{actions}</div>
            </Reveal>
          )}
          {meta && meta.length > 0 && (
            <Reveal delay={0.3}>
              <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-2 border-t border-[#dbe5e1] pt-5 font-mono text-[12px] uppercase tracking-[0.12em] text-[#6b8089]">
                {meta.map((m) => (
                  <li key={m} className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#0f766e]" />
                    {m}
                  </li>
                ))}
              </ul>
            </Reveal>
          )}
        </div>
        {aside && (
          <Reveal delay={0.2} y={32} className="relative">
            {aside}
          </Reveal>
        )}
      </div>
    </section>
  );
}

/** A framed window for product visuals and diagrams inside a hero or section. */
export function Frame({ children, label, className = "" }: { children: ReactNode; label?: string; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-2xl border border-[#dbe5e1] bg-white shadow-[0_30px_80px_-40px_rgba(12,34,48,0.35)] ${className}`}>
      {label && (
        <div className="flex items-center gap-2 border-b border-[#dbe5e1] bg-[#fafbf9] px-4 py-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#dbe5e1]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#dbe5e1]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#dbe5e1]" />
          <span className="ml-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#6b8089]">{label}</span>
        </div>
      )}
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ cards */

export type CardItem = {
  icon?: ComponentType<{ className?: string }>;
  title: string;
  body: ReactNode;
  href?: string;
  meta?: string;
};

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/** The one card style. Lifts slightly on hover; links when `href` is set. */
export function Card({ icon: Icon, title, body, href, meta, tone = "light" }: CardItem & { tone?: "light" | "dark" }) {
  const dark = tone === "dark";
  const content = (
    <div
      className={`group relative flex h-full flex-col rounded-2xl border p-6 transition-all duration-300 md:p-7 ${
        dark
          ? "border-white/10 bg-white/[0.03] hover:border-[#7dd3c8]/40 hover:bg-white/[0.06]"
          : "border-[#dbe5e1] bg-white hover:-translate-y-0.5 hover:border-[#0f766e]/35 hover:shadow-[0_20px_50px_-30px_rgba(12,34,48,0.35)]"
      }`}
      data-testid={`card-${slug(title)}`}
    >
      {Icon && (
        <div className={`mb-5 flex h-10 w-10 items-center justify-center rounded-xl ${dark ? "bg-[#7dd3c8]/10 text-[#7dd3c8]" : "bg-[#e2f1ed] text-[#0f766e]"}`}>
          <Icon className="h-5 w-5" />
        </div>
      )}
      {meta && <div className={`mb-2 font-mono text-[11px] uppercase tracking-[0.14em] ${dark ? "text-white/45" : "text-[#6b8089]"}`}>{meta}</div>}
      <h3 className={`text-[17px] font-semibold leading-snug ${dark ? "text-white" : "text-[#0c2230]"}`}>{title}</h3>
      <div className={`mt-2.5 text-[15px] leading-relaxed ${dark ? "text-white/60" : "text-[#3d5561]"}`}>{body}</div>
      {href && (
        <ArrowUpRight
          className={`absolute right-5 top-5 h-4 w-4 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 ${dark ? "text-white/40" : "text-[#6b8089] group-hover:text-[#0f766e]"}`}
        />
      )}
    </div>
  );
  return href ? (
    <Link href={href} className="block h-full">
      {content}
    </Link>
  ) : (
    content
  );
}

export function CardGrid({ items, columns = 3, tone = "light" }: { items: CardItem[]; columns?: 2 | 3 | 4; tone?: "light" | "dark" }) {
  const cols = columns === 2 ? "md:grid-cols-2" : columns === 4 ? "md:grid-cols-2 lg:grid-cols-4" : "md:grid-cols-2 lg:grid-cols-3";
  return (
    <Stagger className={`mt-12 grid gap-5 ${cols}`}>
      {items.map((item) => (
        <Card key={item.title} {...item} tone={tone} />
      ))}
    </Stagger>
  );
}

/* ------------------------------------------------------------------ data */

export type Stat = {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  label: ReactNode;
  /** Reference number from the page's References list. */
  cite?: number;
};

/** Large figures with their sources. Every number on the site carries a citation. */
export function StatRow({ stats, tone = "light" }: { stats: Stat[]; tone?: "light" | "dark" }) {
  const dark = tone === "dark";
  return (
    <Stagger className={`mt-12 grid gap-px overflow-hidden rounded-2xl border sm:grid-cols-2 ${stats.length >= 3 ? "lg:grid-cols-3" : ""} ${stats.length === 4 ? "lg:grid-cols-4" : ""} ${dark ? "border-white/10 bg-white/10" : "border-[#dbe5e1] bg-[#dbe5e1]"}`}>
      {stats.map((s, i) => (
        <div key={i} className={`h-full p-7 md:p-8 ${dark ? "bg-[#0b1e28]" : "bg-white"}`}>
          <div className={`font-display text-[2.6rem] font-medium leading-none tracking-[-0.02em] md:text-[3.2rem] ${dark ? "text-white" : "text-[#0c2230]"}`}>
            <CountUp value={s.value} decimals={s.decimals} prefix={s.prefix} suffix={s.suffix} />
            {s.cite != null && <Cite n={s.cite} tone={tone} />}
          </div>
          <p className={`mt-4 text-[15px] leading-relaxed ${dark ? "text-white/60" : "text-[#3d5561]"}`}>{s.label}</p>
        </div>
      ))}
    </Stagger>
  );
}

/** Superscript citation marker that jumps to the matching reference. */
export function Cite({ n, tone = "light" }: { n: number; tone?: "light" | "dark" }) {
  return (
    <a
      href={`#ref-${n}`}
      onClick={(e) => {
        e.preventDefault();
        document.getElementById(`ref-${n}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      }}
      className={`ml-0.5 align-super font-mono text-[0.45em] font-medium no-underline ${tone === "dark" ? "text-[#7dd3c8]" : "text-[#0f766e]"} hover:underline`}
      aria-label={`Reference ${n}`}
    >
      [{n}]
    </a>
  );
}

export type Reference = { n: number; text: ReactNode; href?: string; id?: string };

/** Numbered reference list. Pair with <Cite n={…} />. */
export function References({ items, title = "References" }: { items: Reference[]; title?: string }) {
  return (
    <div className="mt-4" data-testid="references">
      <Kicker>{title}</Kicker>
      <ol className="mt-6 divide-y divide-[#dbe5e1] border-y border-[#dbe5e1]">
        {items.map((r) => (
          <li key={r.n} id={`ref-${r.n}`} className="grid scroll-mt-28 grid-cols-[2.5rem_1fr] gap-2 py-4 text-[14px] leading-relaxed text-[#3d5561] target:bg-[#e2f1ed]">
            <span className="font-mono text-[#0f766e]">[{r.n}]</span>
            <span>
              {r.text}
              {r.href && (
                <>
                  {" "}
                  <a href={r.href} target="_blank" rel="noopener noreferrer" className="font-mono text-[12px] text-[#0f766e] underline-offset-2 hover:underline">
                    {r.id ?? r.href.replace(/^https?:\/\//, "")}
                  </a>
                </>
              )}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Horizontal bar comparison, drawn in when visible. Values share one scale. */
export function BarCompare({
  bars,
  unit = "",
  caption,
}: {
  bars: { label: string; value: number; highlight?: boolean }[];
  unit?: string;
  caption?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -15% 0px" });
  const reduce = useReducedMotion();
  const max = Math.max(...bars.map((b) => b.value));
  return (
    <figure ref={ref} className="rounded-2xl border border-[#dbe5e1] bg-white p-6 md:p-8">
      <div className="space-y-5">
        {bars.map((b, i) => (
          <div key={b.label}>
            <div className="flex items-baseline justify-between gap-4 text-[14px]">
              <span className="text-[#3d5561]">{b.label}</span>
              <span className="font-mono tabular-nums text-[#0c2230]">
                {b.value.toLocaleString("en-US")}
                {unit}
              </span>
            </div>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[#f0f5f3]">
              <motion.div
                className={`h-full rounded-full ${b.highlight ? "bg-[#b45309]" : "bg-[#0f766e]"}`}
                initial={reduce ? false : { width: 0 }}
                animate={inView || reduce ? { width: `${(b.value / max) * 100}%` } : undefined}
                style={reduce ? { width: `${(b.value / max) * 100}%` } : undefined}
                transition={{ duration: 1.1, ease: EASE, delay: 0.1 + i * 0.12 }}
              />
            </div>
          </div>
        ))}
      </div>
      {caption && <figcaption className="mt-6 border-t border-[#dbe5e1] pt-4 text-[13px] leading-relaxed text-[#6b8089]">{caption}</figcaption>}
    </figure>
  );
}

/* ----------------------------------------------------------------- flows */

export type StepItem = { title: string; body: ReactNode; meta?: string };

/** Numbered sequence with a connecting line that draws in as it scrolls into view. */
export function Steps({ steps, tone = "light" }: { steps: StepItem[]; tone?: "light" | "dark" }) {
  const dark = tone === "dark";
  const ref = useRef<HTMLOListElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -15% 0px" });
  const reduce = useReducedMotion();
  return (
    <ol ref={ref} className="relative mt-12 space-y-0">
      <motion.span
        aria-hidden
        className={`absolute left-[19px] top-2 w-px origin-top ${dark ? "bg-[#7dd3c8]/40" : "bg-[#0f766e]/30"}`}
        style={{ bottom: 8 }}
        initial={reduce ? false : { scaleY: 0 }}
        animate={inView || reduce ? { scaleY: 1 } : undefined}
        transition={{ duration: 1.4, ease: EASE }}
      />
      {steps.map((s, i) => (
        <Reveal as="li" key={s.title} delay={0.1 + i * 0.08} className="relative grid grid-cols-[40px_1fr] gap-5 pb-10 last:pb-0">
          <span
            className={`relative z-10 flex h-10 w-10 items-center justify-center rounded-full border font-mono text-[13px] ${
              dark ? "border-[#7dd3c8]/40 bg-[#0b1e28] text-[#7dd3c8]" : "border-[#0f766e]/30 bg-[#fafbf9] text-[#0f766e]"
            }`}
          >
            {String(i + 1).padStart(2, "0")}
          </span>
          <div className="pt-1.5">
            {s.meta && <div className={`font-mono text-[11px] uppercase tracking-[0.14em] ${dark ? "text-white/45" : "text-[#6b8089]"}`}>{s.meta}</div>}
            <h3 className={`text-[18px] font-semibold ${dark ? "text-white" : "text-[#0c2230]"}`}>{s.title}</h3>
            <div className={`mt-2 max-w-2xl text-[15px] leading-relaxed ${dark ? "text-white/60" : "text-[#3d5561]"}`}>{s.body}</div>
          </div>
        </Reveal>
      ))}
    </ol>
  );
}

/** Two-column feature row: text on one side, a visual on the other. */
export function Split({
  kicker,
  index,
  title,
  body,
  points,
  visual,
  reverse = false,
  action,
}: {
  kicker?: string;
  index?: string;
  title: ReactNode;
  body: ReactNode;
  points?: string[];
  visual: ReactNode;
  reverse?: boolean;
  action?: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-12 lg:grid-cols-2 lg:gap-16">
      <Reveal className={reverse ? "lg:order-2" : ""}>
        {kicker && <Kicker index={index}>{kicker}</Kicker>}
        <h3 className="mt-4 font-display text-[1.75rem] font-medium leading-[1.15] tracking-[-0.015em] text-[#0c2230] md:text-[2.1rem]">{title}</h3>
        <div className="mt-4 text-[16px] leading-relaxed text-[#3d5561]">{body}</div>
        {points && (
          <ul className="mt-6 space-y-3">
            {points.map((p) => (
              <li key={p} className="flex gap-3 text-[15px] leading-relaxed text-[#3d5561]">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0f766e]" />
                {p}
              </li>
            ))}
          </ul>
        )}
        {action && <div className="mt-7">{action}</div>}
      </Reveal>
      <Reveal delay={0.12} y={32} className={reverse ? "lg:order-1" : ""}>
        {visual}
      </Reveal>
    </div>
  );
}

/** Boxed aside for notes, scope limits and caveats. */
export function Callout({ title, children, tone = "note" }: { title: string; children: ReactNode; tone?: "note" | "limit" }) {
  const limit = tone === "limit";
  return (
    <Reveal>
      <aside className={`rounded-2xl border-l-[3px] p-6 md:p-7 ${limit ? "border-[#b45309] bg-[#fdf6ec]" : "border-[#0f766e] bg-[#e2f1ed]/60"}`}>
        <div className={`font-mono text-[11px] uppercase tracking-[0.14em] ${limit ? "text-[#b45309]" : "text-[#0f766e]"}`}>{limit ? "Limitation" : "Note"}</div>
        <h3 className="mt-2 text-[17px] font-semibold text-[#0c2230]">{title}</h3>
        <div className="mt-2 text-[15px] leading-relaxed text-[#3d5561]">{children}</div>
      </aside>
    </Reveal>
  );
}

/** Large pull statement, used once per page at most. */
export function Statement({ children, attribution }: { children: ReactNode; attribution?: string }) {
  return (
    <Reveal className="mx-auto max-w-4xl text-center">
      <p className="font-display text-[1.75rem] font-normal leading-[1.3] tracking-[-0.015em] text-white md:text-[2.4rem]">{children}</p>
      {attribution && <p className="mt-6 font-mono text-[12px] uppercase tracking-[0.16em] text-[#7dd3c8]">{attribution}</p>}
    </Reveal>
  );
}

/** Definition-style rows: a term on the left, detail on the right. */
export function SpecList({ rows }: { rows: { term: string; detail: ReactNode }[] }) {
  return (
    <Stagger as="div" className="mt-12 divide-y divide-[#dbe5e1] border-y border-[#dbe5e1]">
      {rows.map((r) => (
        <div key={r.term} className="grid gap-2 py-6 md:grid-cols-[16rem_1fr] md:gap-10">
          <div className="text-[15px] font-semibold text-[#0c2230]">{r.term}</div>
          <div className="text-[15px] leading-relaxed text-[#3d5561]">{r.detail}</div>
        </div>
      ))}
    </Stagger>
  );
}

/* ------------------------------------------------------------------- CTA */

export function CtaBand({
  title,
  body,
  primary,
  secondary,
}: {
  title: string;
  body: string;
  primary: { label: string; href: string; external?: boolean; testId?: string };
  secondary?: { label: string; href: string; external?: boolean; testId?: string };
}) {
  return (
    <Section id="cta" tone="deep">
      <Reveal className="mx-auto max-w-3xl text-center">
        <Kicker tone="dark">Next step</Kicker>
        <h2 className="mt-5 font-display text-[2.2rem] font-medium leading-[1.1] tracking-[-0.02em] text-white md:text-[3rem]">{title}</h2>
        <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed text-white/65">{body}</p>
        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <ButtonLink href={primary.href} external={primary.external} variant="light" arrow testId={primary.testId ?? "link-cta-primary"}>
            {primary.label}
          </ButtonLink>
          {secondary && (
            <ButtonLink href={secondary.href} external={secondary.external} variant="ghost" testId={secondary.testId ?? "link-cta-secondary"}>
              {secondary.label}
            </ButtonLink>
          )}
        </div>
      </Reveal>
    </Section>
  );
}

/* ---------------------------------------------------------------- photos */

export type PhotoName =
  | "bacterial-colonies"
  | "care-team"
  | "case-conference"
  | "clinical-pharmacist"
  | "corridor-tablet"
  | "hallway-consult"
  | "lab-microscope"
  | "lab-scientists"
  | "nurse-charting"
  | "petri-dish"
  | "physician-desk"
  | "physician-records"
  | "physician-tablet"
  | "rounds-phone"
  | "scientist-screen"
  | "tablet-closeup"
  | "team-tablets"
  | "ward-round";

/** Licensed Adobe Stock photographs, served as 800w and 1600w WebP from public/images/site. */
export function photoSrc(name: PhotoName, width: 800 | 1600 = 1600) {
  return `${import.meta.env.BASE_URL}images/site/${name}-${width}.webp`;
}

/**
 * A photograph in the site's frame: rounded, softly tinted toward the
 * palette, with a slow zoom-out as it scrolls through the viewport.
 */
export function Photo({
  name,
  alt,
  label,
  className = "",
  aspect = "aspect-[4/3]",
  sizes = "(min-width: 1024px) 50vw, 100vw",
  priority = false,
}: {
  name: PhotoName;
  alt: string;
  label?: string;
  className?: string;
  aspect?: string;
  sizes?: string;
  priority?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const eased = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.4 });
  const zoom = useTransform(eased, [0, 1], [1.12, 1]);
  return (
    <div
      ref={ref}
      className={`relative overflow-hidden rounded-[1.5rem] border border-[#dbe5e1] bg-[#e2f1ed] shadow-[0_30px_80px_-45px_rgba(12,34,48,0.45)] ${aspect} ${className}`}
      data-testid={`photo-${name}`}
    >
      <motion.img
        src={photoSrc(name)}
        srcSet={`${photoSrc(name, 800)} 800w, ${photoSrc(name, 1600)} 1600w`}
        sizes={sizes}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        className="absolute inset-0 h-full w-full object-cover"
        style={reduce ? undefined : { scale: zoom }}
      />
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,transparent_55%,rgba(11,30,40,0.55)),linear-gradient(120deg,rgba(15,118,110,0.10),transparent_50%)] mix-blend-multiply" />
      {label && (
        <div className="absolute bottom-4 left-4 rounded-full bg-white/90 px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#0c2230] backdrop-blur md:bottom-5 md:left-5">
          {label}
        </div>
      )}
    </div>
  );
}

/**
 * The photo band that follows each page hero: one wide image, or two or
 * three images side by side, each with an optional role label.
 */
export function PhotoBand({
  photos,
}: {
  photos: { name: PhotoName; alt: string; label?: string }[];
}) {
  const single = photos.length === 1;
  return (
    <section className="relative bg-[#fafbf9] pb-4 md:pb-8" data-testid="photo-band">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-6 lg:px-8">
        <Stagger className={`grid gap-4 md:gap-5 ${single ? "" : photos.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3"}`}>
          {photos.map((p, i) => (
            <Photo
              key={p.name}
              {...p}
              aspect={single ? "aspect-[4/3] md:aspect-[21/9]" : "aspect-[4/3]"}
              sizes={single ? "(min-width: 1152px) 1152px, 100vw" : "(min-width: 768px) 50vw, 100vw"}
              priority={i === 0}
            />
          ))}
        </Stagger>
      </div>
    </section>
  );
}

/**
 * Half-blended band: a photograph fills one side of the section and fades
 * into the paper background, with short text on the other side.
 */
export function BlendBand({
  id,
  photo,
  kicker,
  index,
  title,
  body,
  action,
  side = "right",
  tone = "paper",
}: {
  id?: string;
  photo: { name: PhotoName; alt: string };
  kicker?: string;
  index?: string;
  title: ReactNode;
  body?: ReactNode;
  action?: ReactNode;
  side?: "left" | "right";
  tone?: "paper" | "tint";
}) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const scale = useTransform(scrollYProgress, [0, 1], [1.12, 1.02]);
  const bg = tone === "tint" ? "#f0f5f3" : "#fafbf9";
  const rgb = tone === "tint" ? "240,245,243" : "250,251,249";
  const toward = side === "right" ? "90deg" : "270deg";
  return (
    <section
      ref={ref}
      id={id}
      className="relative overflow-hidden border-t border-[#dbe5e1]"
      style={{ backgroundColor: bg }}
      data-testid={`blend-${photo.name}`}
    >
      <div className={`relative h-64 overflow-hidden sm:h-80 md:absolute md:inset-y-0 md:h-auto md:w-[64%] ${side === "right" ? "md:right-0" : "md:left-0"}`}>
        <motion.img
          src={photoSrc(photo.name)}
          srcSet={`${photoSrc(photo.name, 800)} 800w, ${photoSrc(photo.name, 1600)} 1600w`}
          sizes="(min-width: 768px) 64vw, 100vw"
          alt={photo.alt}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
          style={reduce ? undefined : { scale }}
        />
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(120deg,rgba(15,118,110,0.12),transparent_55%)] mix-blend-multiply" />
        <div
          aria-hidden
          className="absolute inset-0 md:hidden"
          style={{ background: `linear-gradient(180deg, rgba(${rgb},0) 45%, rgba(${rgb},1) 100%)` }}
        />
        <div
          aria-hidden
          className="absolute inset-0 hidden md:block"
          style={{ background: `linear-gradient(${toward}, rgba(${rgb},1) 0%, rgba(${rgb},0.85) 18%, rgba(${rgb},0.35) 42%, rgba(${rgb},0) 65%)` }}
        />
      </div>
      <div className="relative mx-auto flex w-full max-w-6xl px-5 pb-16 sm:px-6 md:min-h-[520px] md:items-center md:py-24 lg:px-8">
        <Reveal className={`max-w-md ${side === "left" ? "md:ml-auto" : ""}`}>
          {kicker && <Kicker index={index}>{kicker}</Kicker>}
          <h2 className="mt-4 font-display text-[2rem] font-medium leading-[1.12] tracking-[-0.02em] text-[#0c2230] md:text-[2.6rem]">{title}</h2>
          {body && <p className="mt-5 text-[17px] leading-relaxed text-[#3d5561]">{body}</p>}
          {action && <div className="mt-7">{action}</div>}
        </Reveal>
      </div>
    </section>
  );
}
