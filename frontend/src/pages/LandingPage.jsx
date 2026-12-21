import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import {
  ArrowRight,
  Globe2,
  Languages,
  Menu,
  Play,
  ShieldCheck,
  Sparkles,
  Video,
  X,
} from "lucide-react";
import BrandLogo from "../components/BrandLogo.jsx";
import ThemeSelector from "../components/ThemeSelector.jsx";
import HeroConversationStage from "../components/landing/HeroConversationStage.jsx";
import FeatureShowcase from "../components/landing/FeatureShowcase.jsx";
import FeatureAtlasGrid from "../components/landing/FeatureAtlasGrid.jsx";
import PrivacyArchitecture from "../components/landing/PrivacyArchitecture.jsx";
import "./landing.css";

const HERO_PHRASES = [
  "across languages.",
  "with live grammar AI.",
  "over HD video calls.",
  "with total control.",
];

const GREETINGS = [
  "नमस्ते · Hindi",
  "Hola · Spanish",
  "Bonjour · French",
  "こんにちは · Japanese",
  "Hallo · German",
  "안녕하세요 · Korean",
  "مرحبا · Arabic",
  "Olá · Portuguese",
  "নমস্কার · Bengali",
  "Ciao · Italian",
  "Merhaba · Turkish",
  "Привет · Russian",
  "Hallo · Dutch",
  "你好 · Mandarin",
];

const CAPABILITY_TOKENS = [
  "Stream Chat & Video",
  "Azure & LibreTranslate",
  "LanguageTool Grammar Check",
  "12 AI Writing Modes",
  "Mutually-Consented Captions",
  "Custom Chat Wallpapers",
  "AI Assistant Tutor",
  "Language Studio Reports",
  "14-Topic News & Daily Briefing",
  "Communities & #Channels",
  "Saved Tasks & Reminders",
  "Focus Mode Quiet Hours",
  "32 Themes · NDJSON Export",
];

export default function LandingPage({ authUser }) {
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [mobileMenu, setMobileMenu] = useState(false);
  const progressRef = useRef(null);
  const rootRef = useRef(null);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    const timer = setInterval(() => {
      setPhraseIdx((i) => (i + 1) % HERO_PHRASES.length);
    }, 3200);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const updateProgress = () => {
      const node = progressRef.current;
      if (!node) return;
      const max =
        document.documentElement.scrollHeight - window.innerHeight || 1;
      const ratio = Math.min(1, Math.max(0, window.scrollY / max));
      node.style.transform = `scaleX(${ratio})`;
    };
    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    return () => window.removeEventListener("scroll", updateProgress);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      typeof IntersectionObserver === "undefined"
    )
      return;

    const nodes = Array.from(root.querySelectorAll(".reveal-item"));
    for (const el of nodes) {
      el.dataset.animate = "true";
      if (el.getBoundingClientRect().top <= window.innerHeight * 1.1) {
        el.dataset.visible = "true";
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            for (const item of nodes) {
              if (item.getBoundingClientRect().top <= window.innerHeight * 1.15) {
                item.dataset.visible = "true";
                observer.unobserve(item);
              }
            }
            entry.target.dataset.visible = "true";
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.02, rootMargin: "0px 0px 80px 0px" },
    );

    for (const el of nodes) {
      if (el.dataset.visible !== "true") observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  const navLinks = [
    ["#hero-stage", "Interactive Demo"],
    ["#live-demo", "6 Workspaces"],
    ["#all-features", "All Features"],
    ["#privacy", "Privacy"],
  ];

  const primaryHref = authUser ? "/" : "/signup";
  const primaryLabel = authUser ? "Open workspace" : "Create free account";

  return (
    <div ref={rootRef} className="landing-shell">
      {/* Scroll progress indicator */}
      <div
        ref={progressRef}
        aria-hidden="true"
        className="landing-progress"
        style={{ transform: "scaleX(0)" }}
      />

      {/* Sticky Glass Navbar */}
      <header className="sticky top-0 z-40 border-b border-base-content/10 bg-base-100/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <BrandLogo size="md" to={authUser ? "/welcome" : "/"} />

          <nav
            aria-label="Landing sections"
            className="hidden items-center gap-1 md:flex"
          >
            {navLinks.map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="rounded-lg px-3 py-2 text-sm font-medium text-base-content/75 transition hover:bg-base-200 hover:text-base-content"
              >
                {label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <ThemeSelector />
            {!authUser && (
              <Link
                to="/login"
                className="btn btn-ghost btn-sm hidden sm:inline-flex"
              >
                Sign in
              </Link>
            )}
            <Link
              to={primaryHref}
              className="btn btn-primary btn-sm rounded-full px-4 shadow-sm"
            >
              {authUser ? "Open app" : "Get started"}
              <ArrowRight size={15} />
            </Link>
            <button
              type="button"
              className="btn btn-ghost btn-square btn-sm md:hidden"
              aria-label={mobileMenu ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenu}
              onClick={() => setMobileMenu((v) => !v)}
            >
              {mobileMenu ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {mobileMenu && (
          <nav
            aria-label="Mobile landing navigation"
            className="border-t border-base-content/10 bg-base-100 px-4 py-3 md:hidden"
          >
            <div className="grid gap-1">
              {navLinks.map(([href, label]) => (
                <a
                  key={href}
                  href={href}
                  onClick={() => setMobileMenu(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-base-200"
                >
                  {label}
                </a>
              ))}
              {!authUser && (
                <Link
                  to="/login"
                  onClick={() => setMobileMenu(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-semibold text-primary hover:bg-base-200"
                >
                  Sign in
                </Link>
              )}
            </div>
          </nav>
        )}
      </header>

      <main>
        {/* Hero Section */}
        <section className="relative overflow-hidden pb-14 pt-10 sm:pt-16 lg:pb-20 lg:pt-20">
          <div className="landing-hero-bg" aria-hidden="true">
            <div className="landing-hero-grid" />
            <div className="landing-orb landing-orb-a" />
            <div className="landing-orb landing-orb-b" />
            <div className="landing-orb landing-orb-c" />
          </div>

          <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:px-8">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3.5 py-1.5 text-xs font-semibold text-primary">
                <Sparkles size={14} />
                Multilingual Messaging · Video · AI Studio · Communities
              </div>

              <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-[3.5rem] lg:leading-[1.05]">
                Real conversations,
                <br />
                <span className="kinetic-word-stage">
                  <span
                    key={phraseIdx}
                    className="kinetic-word kinetic-word-enter"
                  >
                    {HERO_PHRASES[phraseIdx]}
                  </span>
                </span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-base-content/75 sm:text-lg">
                Connect with native speakers worldwide in real-time chat and HD
                video calls—backed by instant message translation, live English
                grammar coaching, AI writing assistance, curated news,
                communities, and a private learning studio.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to={primaryHref}
                  className="btn btn-primary rounded-full px-6 shadow-lg shadow-primary/25"
                >
                  {primaryLabel}
                  <ArrowRight size={17} />
                </Link>
                <a
                  href="#live-demo"
                  className="btn btn-outline rounded-full px-5"
                >
                  <Play size={15} />
                  Explore all modules
                </a>
                {!authUser && (
                  <Link
                    to="/login"
                    className="btn btn-ghost rounded-full px-4"
                  >
                    Sign in
                  </Link>
                )}
              </div>

              {/* Quick verified metrics bar */}
              <dl className="mt-9 grid grid-cols-2 gap-3 border-t border-base-content/10 pt-6 sm:grid-cols-4">
                {[
                  ["15+ Languages", "Partner & flag matching"],
                  ["12 AI Tools", "Opt-in draft & reply modes"],
                  ["14 News Topics", "Briefings & chat sharing"],
                  ["32 Themes", "Focus mode & data export"],
                ].map(([title, sub]) => (
                  <div key={title}>
                    <dt className="text-sm font-bold text-base-content">
                      {title}
                    </dt>
                    <dd className="mt-0.5 text-xs text-base-content/65">
                      {sub}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Interactive Kinetic Hero Stage */}
            <div id="hero-stage">
              <HeroConversationStage />
            </div>
          </div>
        </section>

        {/* Dual-Track Kinetic Language & Feature Marquee */}
        <section
          aria-label="Supported languages and features"
          className="border-y border-base-content/10 bg-base-200/45 py-6"
        >
          <div className="space-y-3">
            <div className="marquee-viewport">
              <div className="marquee-track marquee-left">
                {[...GREETINGS, ...GREETINGS].map((item, idx) => (
                  <span
                    key={`${item}-${idx}`}
                    className="inline-flex items-center gap-2 rounded-full border border-base-content/15 bg-base-100 px-3.5 py-1.5 text-xs font-medium shadow-sm"
                  >
                    <Globe2 size={13} className="text-primary" />
                    {item}
                  </span>
                ))}
              </div>
            </div>

            <div className="marquee-viewport">
              <div className="marquee-track marquee-right">
                {[...CAPABILITY_TOKENS, ...CAPABILITY_TOKENS].map((item, idx) => (
                  <span
                    key={`${item}-${idx}`}
                    className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3.5 py-1.5 text-xs font-semibold text-primary"
                  >
                    <Languages size={13} className="text-[#ea783f]" />
                    {item}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Interactive 6-Module Workspace Explorer */}
        <FeatureShowcase />

        {/* Complete Feature Atlas Grid */}
        <FeatureAtlasGrid />

        {/* Consent-First Privacy Architecture */}
        <PrivacyArchitecture />

        {/* Final Conversion Banner */}
        <section
          aria-labelledby="cta-heading"
          className="mx-auto w-full max-w-7xl px-4 pb-20 pt-4 sm:px-6 lg:px-8"
        >
          <div className="grid overflow-hidden rounded-3xl border border-base-content/15 bg-[#173fb6] text-white shadow-2xl lg:grid-cols-[1.1fr_0.9fr]">
            <div className="flex flex-col justify-center p-7 sm:p-12">
              <span className="inline-flex w-fit items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-md">
                <ShieldCheck size={14} className="text-[#ff975c]" />
                Ready in under 60 seconds
              </span>
              <h2
                id="cta-heading"
                className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl"
              >
                Start talking across borders today.
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/85 sm:text-base">
                Set your native and learning languages during onboarding, match
                with real partners, customize your chat wallpapers, and unlock
                consent-gated AI writing and translation tools.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  to={primaryHref}
                  className="btn rounded-full border-0 bg-[#ea783f] px-6 text-white hover:bg-[#dc6930]"
                >
                  {primaryLabel}
                  <ArrowRight size={17} />
                </Link>
                {!authUser && (
                  <Link
                    to="/login"
                    className="btn btn-outline rounded-full border-white/40 px-5 text-white hover:border-white hover:bg-white/15"
                  >
                    Sign in to existing account
                  </Link>
                )}
              </div>
              <div className="mt-8 flex flex-wrap gap-5 text-xs text-white/75">
                <span className="flex items-center gap-1.5">
                  <Video size={14} /> 1-on-1 Stream Video
                </span>
                <span className="flex items-center gap-1.5">
                  <Languages size={14} /> Azure & LibreTranslate
                </span>
                <span className="flex items-center gap-1.5">
                  <Sparkles size={14} /> LanguageTool & AI Tutor
                </span>
              </div>
            </div>

            <div className="relative min-h-[260px] overflow-hidden bg-[#102c88]">
              <img
                src="/auth-conversation.webp"
                alt="Sculptural speech balloons representing multilingual conversations on io.chat"
                className="size-full object-cover object-center"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#081349]/75 via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#173fb6] lg:via-transparent" />
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-base-content/10 bg-base-200/45 py-10">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <BrandLogo size="sm" to={authUser ? "/welcome" : "/"} />
            <p className="mt-2 text-xs text-base-content/65">
              Real-time chat, video calling, translation, grammar coaching,
              news, communities, and personal learning workspace.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-base-content/75">
            <a href="#live-demo" className="hover:text-primary">
              Workspaces
            </a>
            <a href="#all-features" className="hover:text-primary">
              Features
            </a>
            <a href="#privacy" className="hover:text-primary">
              Privacy
            </a>
            <Link to="/login" className="hover:text-primary">
              Sign in
            </Link>
            <Link to="/signup" className="font-semibold text-primary hover:underline">
              Create account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
