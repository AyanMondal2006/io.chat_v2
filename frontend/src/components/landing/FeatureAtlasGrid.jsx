import { useState } from "react";
import {
  Bell,
  Bookmark,
  BookOpen,
  Captions,
  Compass,
  Download,
  Image as ImageIcon,
  Languages,
  MessageCircle,
  MessagesSquare,
  Mic,
  MoonStar,
  Newspaper,
  Palette,
  ShieldCheck,
  Sparkles,
  Video,
  WandSparkles,
} from "lucide-react";

const CATEGORIES = [
  { id: "all", label: "All Features" },
  { id: "comm", label: "Chat & Calls" },
  { id: "ai", label: "AI & Language" },
  { id: "social", label: "News & Social" },
  { id: "control", label: "Workspace & Privacy" },
];

const FEATURES = [
  {
    category: "comm",
    icon: MessageCircle,
    title: "Real-Time 1-on-1 Chat",
    route: "/chat",
    desc: "Stream-powered messaging with unread & favorites filters, presence status, typing indicator, reply threads, segmented reactions, and message search with jump-to-message.",
  },
  {
    category: "comm",
    icon: ImageIcon,
    title: "Custom Chat Wallpapers",
    route: "/chat",
    desc: "6 curated gradients, custom color picker, or local photo upload with drag-to-crop Fill/Fit positioning, toggleable doodles, and a 0–80% dim slider.",
  },
  {
    category: "comm",
    icon: Video,
    title: "HD Video Calls & PiP",
    route: "/calls",
    desc: "Instant video rooms with camera/mic switching, screen sharing, reactions, live connection quality, call timer, Picture-in-Picture, fullscreen, and call rejoin history.",
  },
  {
    category: "comm",
    icon: Captions,
    title: "Consented Live Captions",
    route: "/call",
    desc: "Experimental on-device speech recognition in 6 spoken languages with a per-phrase mutual consent handshake and live translation for your call partner.",
  },
  {
    category: "comm",
    icon: Mic,
    title: "Voice Notes & Transcripts",
    route: "/chat",
    desc: "Record audio messages right in the composer, with opt-in transcription, translation, AI summaries, and searchable transcript saving when enabled.",
  },
  {
    category: "ai",
    icon: Languages,
    title: "In-Chat Message Translation",
    route: "/chat",
    desc: "Azure Translator & LibreTranslate support with auto-detection, dynamic language catalogs, per-message toggles, or automatic translation for incoming messages.",
  },
  {
    category: "ai",
    icon: WandSparkles,
    title: "Grammar & 12 AI Writing Modes",
    route: "/chat",
    desc: "Live English spelling & agreement review via LanguageTool + offline rules, plus 12 AI rewrites, 3 alternatives, reply suggestions, and unread conversation summaries.",
  },
  {
    category: "ai",
    icon: Sparkles,
    title: "Dedicated AI Tutor",
    route: "/assistant",
    desc: "Persistent, searchable, renameable AI conversations with 4 modes (Ask, Practice English, Improve writing, Summarize), explicit consent, and optional 4-turn context.",
  },
  {
    category: "ai",
    icon: BookOpen,
    title: "Language Studio & Report",
    route: "/studio",
    desc: "Word of the Day, Vocabulary Notebook, Grammar Correction History, AI practice exercises, Conversation Practice, and a 7-day + all-time progress report.",
  },
  {
    category: "social",
    icon: Compass,
    title: "Ranked Partner Discovery",
    route: "/",
    desc: "Discover language exchange partners scored by complementary native/learning languages, shared topics, goals, and communication style—searchable by @username or city.",
  },
  {
    category: "social",
    icon: MessagesSquare,
    title: "Communities & #Channels",
    route: "/community",
    desc: "Create or join public and invite-only language communities with custom #channels, threaded discussions, owner announcements, likes, and moderation tools.",
  },
  {
    category: "social",
    icon: Newspaper,
    title: "Curated Global News Feed",
    route: "/news",
    desc: "Browse 14 topics across 8 countries with a Featured Stories carousel, cross-source Related Coverage, bookmarking, and one-click Share to Chat draft.",
  },
  {
    category: "social",
    icon: Sparkles,
    title: "AI News Briefings & Takeaways",
    route: "/news",
    desc: "Consent-gated AI selects up to 5 top headlines for a Daily Briefing, pulls key sentences from excerpts, simplifies English, or translates summaries.",
  },
  {
    category: "control",
    icon: Bookmark,
    title: "Saved Messages, Notes & Tasks",
    route: "/saved",
    desc: "Organize notes, links, saved messages, bookmarked articles, vocabulary, and due-dated tasks with live reminder banners across the app.",
  },
  {
    category: "control",
    icon: MoonStar,
    title: "Focus Mode & Quiet Hours",
    route: "/settings",
    desc: "Silence notifications for 25 or 60 minutes while still allowing VIP contacts from your allowlist to reach you cleanly.",
  },
  {
    category: "control",
    icon: ShieldCheck,
    title: "Local Privacy & Safety Guard",
    route: "/settings",
    desc: "Optional browser-side scanner warns on OTPs/passcodes, unusual IP or punycode URLs, repeated links, and urgent scam phrasing—plus user blocking and reporting.",
  },
  {
    category: "control",
    icon: Palette,
    title: "32 Built-In Themes & Low-Data",
    route: "/settings",
    desc: "Switch instantly across 32 DaisyUI themes (Light, Night, Synthwave, Nord, Sunset & more), plus a Low-Bandwidth mode for news images, polling, and video calls.",
  },
  {
    category: "control",
    icon: Download,
    title: "Profile Thumbnails & Data Export",
    route: "/profile",
    desc: "Upload and auto-optimize 256×256 JPEG avatars, set your @username, download your full NDJSON account archive, request Stream exports, or delete your account cleanly.",
  },
];

function spotlightMove(event) {
  const card = event.currentTarget;
  const rect = card.getBoundingClientRect();
  card.style.setProperty("--mx", `${event.clientX - rect.left}px`);
  card.style.setProperty("--my", `${event.clientY - rect.top}px`);
}

export default function FeatureAtlasGrid() {
  const [filter, setFilter] = useState("all");
  const visible =
    filter === "all"
      ? FEATURES
      : FEATURES.filter((item) => item.category === filter);

  return (
    <section
      id="all-features"
      aria-labelledby="atlas-heading"
      className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
    >
      <div className="flex flex-col justify-between gap-5 xl:flex-row xl:items-end">
        <div className="max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
            Complete feature atlas
          </p>
          <h2
            id="atlas-heading"
            className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl"
          >
            Everything shipped inside io.chat.
          </h2>
          <p className="mt-3 text-base text-base-content/70">
            Filter by area to see every capability across messaging, calling,
            translation, AI tutoring, news, communities, and privacy controls.
          </p>
        </div>

        <div
          className="flex flex-wrap gap-1.5 xl:shrink-0"
          role="group"
          aria-label="Filter features by category"
        >
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              aria-pressed={filter === cat.id}
              onClick={() => setFilter(cat.id)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                filter === cat.id
                  ? "border-primary bg-primary text-primary-content shadow-sm"
                  : "border-base-content/15 bg-base-200/70 text-base-content/75 hover:bg-base-200"
              }`}
            >
              {cat.label}
              {cat.id === "all" && ` (${FEATURES.length})`}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((item, idx) => {
          const Icon = item.icon;
          return (
            <article
              key={item.title}
              onPointerMove={spotlightMove}
              className="bento-card reveal-item flex flex-col p-5"
              style={{ "--stagger": `${(idx % 6) * 45}ms` }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Icon size={20} />
                </span>
                <span className="rounded-full border border-base-content/15 bg-base-100/80 px-2.5 py-0.5 font-mono text-[11px] text-base-content/65">
                  {item.route}
                </span>
              </div>
              <h3 className="mt-4 text-lg font-bold tracking-tight">
                {item.title}
              </h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-base-content/75">
                {item.desc}
              </p>
            </article>
          );
        })}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-base-content/10 bg-base-200/50 px-5 py-3.5 text-xs text-base-content/75">
        <span className="flex items-center gap-2">
          <Bell size={15} className="text-primary" />
          Plus real-time contact alerts, due-task reminder banners, and
          notification history in{" "}
          <strong className="font-semibold text-base-content">
            /notifications
          </strong>
          .
        </span>
        <span className="font-mono text-[11px] opacity-80">
          React 19 · Stream Chat & Video · Express · MongoDB
        </span>
      </div>
    </section>
  );
}
