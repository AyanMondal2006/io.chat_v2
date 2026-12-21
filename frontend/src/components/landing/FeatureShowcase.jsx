import { useState } from "react";
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  Languages,
  MessageCircle,
  Newspaper,
  PhoneCall,
  Search,
  ShieldAlert,
  Sparkles,
  Users,
  Video,
  WandSparkles,
} from "lucide-react";

const MODULES = [
  {
    id: "chat",
    title: "Real-Time Messaging & Wallpapers",
    short: "Chats",
    icon: MessageCircle,
    badge: "Stream Chat + Custom Wallpapers",
    summary:
      "Fast 1-on-1 conversations between mutual friends with live presence, typing indicators, threaded replies, message search with jump-to-message, multi-select cleanup, and custom photo/gradient wallpapers.",
    bullets: [
      "Unread, Favorites & All conversation filters + New chat picker",
      "Message search & jump, segmented emoji reactions, reply threads",
      "Multi-message selection: copy, delete for me, or delete for everyone",
      "6 built-in wallpaper presets, custom color, photo upload with Fill/Fit drag crop, doodles & dim slider",
    ],
    renderPreview: () => (
      <div className="space-y-3">
        <div className="flex items-center justify-between rounded-xl border border-base-content/10 bg-base-100 px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <span className="badge badge-primary badge-sm">All</span>
            <span className="badge badge-ghost badge-sm">Unread 3</span>
            <span className="badge badge-ghost badge-sm">Favorites</span>
          </div>
          <span className="flex items-center gap-1 text-xs text-base-content/65">
            <Search size={13} /> Jump to message
          </span>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div className="rounded-xl border border-base-content/10 bg-base-100 p-3">
            <p className="text-xs font-semibold text-primary">
              Custom Wallpapers
            </p>
            <p className="mt-1 text-xs text-base-content/75">
              Midnight, Ocean, Twilight, Meadow, Peach, solid hex colors, or
              your own photo cropped client-side.
            </p>
            <div className="mt-2.5 flex gap-1.5">
              {[
                "#10131c",
                "linear-gradient(135deg,#123a54,#11575d)",
                "linear-gradient(150deg,#22243b,#75465f)",
                "linear-gradient(145deg,#d8e9cb,#a2d6cc)",
                "linear-gradient(145deg,#fff2ce,#f3b9ae)",
              ].map((bg, i) => (
                <span
                  key={i}
                  className="h-5 flex-1 rounded-md border border-base-content/15"
                  style={{ background: bg }}
                />
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-base-content/10 bg-base-100 p-3">
            <p className="text-xs font-semibold text-[#ea783f]">
              Selection & Control
            </p>
            <p className="mt-1 text-xs text-base-content/75">
              Select multiple messages to copy, delete for yourself, or remove
              for both sides, or clear history cleanly.
            </p>
            <div className="mt-2.5 flex items-center justify-between rounded-lg bg-base-200 px-2.5 py-1.5 text-[11px] font-medium">
              <span>2 messages selected</span>
              <span className="text-primary">Copy · Delete</span>
            </div>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: "ai-writing",
    title: "Translation, Grammar & AI Writing",
    short: "Language AI",
    icon: Languages,
    badge: "Azure / LibreTranslate + LanguageTool + AI",
    summary:
      "Translate incoming messages on demand or automatically, catch English spelling and agreement mistakes without losing whitespace, rewrite drafts in 12 tones, and spot suspicious links or OTP leaks locally.",
    bullets: [
      "Azure Translator & LibreTranslate with automatic source detection & dynamic catalog",
      "Opt-in Auto-Check & LanguageTool review with red/blue wavy highlights & Fix All",
      "12 Writing AI actions: Fix grammar, Clarity, Professional, Friendly, Polite, Concise, Expand, Simplify, 3 Alternatives, Reply Suggestions & Summaries",
      "Optional browser-local Privacy Hints flag private OTPs, passwords, IP/punycode links & urgent scams",
    ],
    renderPreview: () => (
      <div className="space-y-3">
        <div className="rounded-xl border border-base-content/10 bg-base-100 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
            <span className="flex items-center gap-1.5 text-primary">
              <WandSparkles size={14} /> 12 Opt-In Writing Actions
            </span>
            <span className="badge badge-outline badge-xs">Explicit Consent</span>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {[
              "Fix grammar",
              "Improve clarity",
              "Make friendly",
              "Make polite",
              "Make concise",
              "3 Alternatives",
              "Suggest replies",
              "Summarize unread",
            ].map((chip) => (
              <span
                key={chip}
                className="rounded-full border border-base-content/15 bg-base-200 px-2.5 py-0.5 text-[11px] font-medium"
              >
                {chip}
              </span>
            ))}
          </div>
        </div>
        <div className="flex items-start gap-2.5 rounded-xl border border-warning/35 bg-warning/10 p-3 text-xs">
          <ShieldAlert size={16} className="mt-0.5 shrink-0 text-warning" />
          <div>
            <p className="font-semibold">Local Privacy Guard</p>
            <p className="mt-0.5 text-base-content/75">
              Detects credential patterns, punycode/IP URLs, and urgent payment
              scams directly in your browser before you send or trust a message.
            </p>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: "calls",
    title: "HD Video Calls & Consented Captions",
    short: "Video Calls",
    icon: Video,
    badge: "Stream Video + Live Speech Captions",
    summary:
      "Launch 1-on-1 video calls right from any chat header. Switch cameras and microphones live, share your screen, pop into Picture-in-Picture, conserve bandwidth, and enable two-party consented live translated captions.",
    bullets: [
      "Mic, camera, screen share, emoji reactions & live connection quality meter",
      "Devices & display drawer with instant camera/mic switch and Picture-in-Picture",
      "Low-bandwidth mode constrains incoming video resolution automatically",
      "Call history saved in Calls tab with 1-click Rejoin + experimental live captions",
    ],
    renderPreview: () => (
      <div className="space-y-3">
        <div className="rounded-xl border border-base-content/10 bg-base-100 p-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <PhoneCall size={14} className="text-success" />
              <span>Joined · Connection: Excellent</span>
            </div>
            <span className="rounded-full bg-base-200 px-2 py-0.5 font-mono text-[11px]">
              12m 48s
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="grid h-20 place-items-center rounded-lg bg-gradient-to-br from-indigo-950 to-slate-900 text-xs font-medium text-white/85">
              Partner Video · SpeakerLayout
            </div>
            <div className="grid h-20 place-items-center rounded-lg border border-base-content/15 bg-base-200 text-xs font-medium">
              Screen Share / PiP Ready
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-between rounded-lg bg-primary/10 px-3 py-2 text-xs">
            <span>
              <strong>Live Captions:</strong> Both participants consented
            </span>
            <span className="font-semibold text-primary">Translate → HI</span>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: "studio",
    title: "AI Assistant & Language Studio",
    short: "Assistant & Studio",
    icon: Sparkles,
    badge: "AI Tutor + Learning Progress",
    summary:
      "Chat with a dedicated AI Assistant with saved searchable conversations, or sharpen your skills in Language Studio with Word of the Day, a personal Vocabulary Notebook, Grammar History, Exercises, and a 7-day progress report.",
    bullets: [
      "AI Assistant: Ask a question, Practice English, Improve writing, Summarize text",
      "Search, rename & delete saved AI chats; opt-in 4-turn conversation context",
      "Language Studio: Word of the Day, Vocabulary notebook & AI practice exercises",
      "7-day & All-time Learning Report tracking accepted corrections & top mistake categories",
    ],
    renderPreview: () => (
      <div className="grid gap-2.5 sm:grid-cols-2">
        <div className="rounded-xl border border-base-content/10 bg-base-100 p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
            <Sparkles size={13} /> AI Assistant Modes
          </p>
          <ul className="mt-2 space-y-1.5 text-xs text-base-content/80">
            <li>• Ask a question</li>
            <li>• Practice English conversation</li>
            <li>• Improve writing clarity</li>
            <li>• Summarize long text</li>
          </ul>
        </div>
        <div className="rounded-xl border border-base-content/10 bg-base-100 p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#ea783f]">
            <BookOpen size={13} /> 7-Day Learning Report
          </p>
          <div className="mt-2 space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-base-content/70">Accepted corrections</span>
              <span className="font-semibold">14 / 52</span>
            </div>
            <div className="flex justify-between">
              <span className="text-base-content/70">Saved vocabulary</span>
              <span className="font-semibold">9 / 38</span>
            </div>
            <div className="flex justify-between">
              <span className="text-base-content/70">Completed exercises</span>
              <span className="font-semibold">5 / 19</span>
            </div>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: "news",
    title: "Global News Feed & AI Briefings",
    short: "News Feed",
    icon: Newspaper,
    badge: "14 Topics · 8 Countries · AI Briefing",
    summary:
      "Read real headlines in your areas of interest, share stories straight into a friend's chat draft, check related coverage from other publishers, translate excerpts, and generate an AI-curated 5-headline Daily Briefing.",
    bullets: [
      "14 interest topics (AI, Tech, Science, Space, Finance, Education, World & more) + 8 countries",
      "Interactive Featured Stories carousel with play/pause & step indicators",
      "One-click Bookmark to Workspace, Share to Chat draft & Related Coverage",
      "Opt-in excerpt translation, AI Key Takeaways, Simplify English & Daily Briefing",
    ],
    renderPreview: () => (
      <div className="space-y-2.5 rounded-xl border border-base-content/10 bg-base-100 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold">Daily Briefing · AI</span>
          <div className="flex gap-1.5 text-[11px]">
            <span className="badge badge-primary badge-sm">AI</span>
            <span className="badge badge-outline badge-sm">Science</span>
            <span className="badge badge-outline badge-sm">World</span>
          </div>
        </div>
        <div className="rounded-lg bg-base-200 p-2.5 text-xs">
          <p className="font-semibold">
            “How multilingual communities build lasting fluency together”
          </p>
          <p className="mt-1 text-base-content/65">
            Bookmark · Share to chat · Related coverage · Translate · Simplify
          </p>
        </div>
      </div>
    ),
  },
  {
    id: "social-workspace",
    title: "Partners, Communities & Saved Workspace",
    short: "Social & Focus",
    icon: Users,
    badge: "Discovery · Groups · Tasks · 32 Themes",
    summary:
      "Find ranked language partners who speak what you are learning, join public or invite-only communities with channels and threads, organize tasks with live reminders, and protect your attention with Focus Mode.",
    bullets: [
      "Ranked Partner Discovery by complementary languages, goals, interests & @username",
      "Public & Private Communities with #channels, threaded discussions, likes & owner moderation",
      "Saved Messages, Notes, Links & Tasks with due-date reminder banners",
      "Focus Mode (25/60 min quiet hours + VIP friend allowlist), 32 themes & NDJSON data export",
    ],
    renderPreview: () => (
      <div className="grid gap-2.5 sm:grid-cols-2">
        <div className="rounded-xl border border-base-content/10 bg-base-100 p-3">
          <p className="text-xs font-semibold text-primary">
            Ranked Partner Match
          </p>
          <p className="mt-1 text-xs text-base-content/75">
            Scores complementary native/learning languages (+4 each), shared
            topics, goals, and chat/call preference.
          </p>
        </div>
        <div className="rounded-xl border border-base-content/10 bg-base-100 p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#ea783f]">
            <Bookmark size={13} /> Saved Workspace & Focus
          </p>
          <p className="mt-1 text-xs text-base-content/75">
            Notes, tasks with due reminders, links, saved messages, transcripts,
            and quiet-hours contact filtering.
          </p>
        </div>
      </div>
    ),
  },
];

export default function FeatureShowcase() {
  const [activeId, setActiveId] = useState(MODULES[0].id);
  const current = MODULES.find((m) => m.id === activeId) || MODULES[0];
  const Icon = current.icon;

  return (
    <section
      id="live-demo"
      aria-labelledby="showcase-heading"
      className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
    >
      <div className="mb-10 max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          Inside the application
        </p>
        <h2
          id="showcase-heading"
          className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl"
        >
          Six connected workspaces built into one app.
        </h2>
        <p className="mt-3 text-base text-base-content/70">
          Switch between tabs below to inspect every module that lives inside
          io.chat—from live messaging and video calls to AI tutoring, curated
          news, communities, and your personal study workspace.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start">
        {/* Left interactive module selector */}
        <div
          role="tablist"
          aria-label="Application workspaces"
          className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0"
        >
          {MODULES.map((mod) => {
            const TabIcon = mod.icon;
            const selected = mod.id === current.id;
            return (
              <button
                key={mod.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveId(mod.id)}
                className={`group flex shrink-0 items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-all lg:w-full ${
                  selected
                    ? "border-primary/45 bg-primary/10 text-base-content shadow-sm"
                    : "border-base-content/10 bg-base-200/50 text-base-content/75 hover:border-base-content/25 hover:bg-base-200"
                }`}
              >
                <span
                  className={`grid size-9 shrink-0 place-items-center rounded-xl transition-colors ${
                    selected
                      ? "bg-primary text-primary-content"
                      : "bg-base-300/70 text-base-content/75 group-hover:text-primary"
                  }`}
                >
                  <TabIcon size={18} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">
                    {mod.short}
                  </span>
                  <span className="hidden truncate text-xs text-base-content/60 lg:block">
                    {mod.badge}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Right live module details + interactive card */}
        <div
          role="tabpanel"
          key={current.id}
          className="bubble-arrive rounded-3xl border border-base-content/15 bg-base-200/60 p-5 sm:p-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Icon size={14} />
              {current.badge}
            </span>
          </div>

          <h3 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
            {current.title}
          </h3>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-base-content/75 sm:text-base">
            {current.summary}
          </p>

          <div className="mt-6">{current.renderPreview()}</div>

          <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
            {current.bullets.map((bullet) => (
              <li
                key={bullet}
                className="flex items-start gap-2.5 rounded-xl border border-base-content/10 bg-base-100/80 p-3 text-xs leading-relaxed text-base-content/85"
              >
                <CheckCircle2
                  size={15}
                  className="mt-0.5 shrink-0 text-primary"
                />
                <span>{bullet}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
