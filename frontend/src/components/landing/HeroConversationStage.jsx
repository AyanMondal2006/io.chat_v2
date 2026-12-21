import { useEffect, useState } from "react";
import {
  Check,
  Languages,
  ShieldCheck,
  Sparkles,
  Video,
  Volume2,
  WandSparkles,
} from "lucide-react";

const SCENES = [
  {
    id: "es",
    label: "Spanish",
    nativeChip: "ES → EN",
    partner: "Elena Morales",
    city: "Madrid · Native Spanish",
    initials: "EM",
    incoming:
      "¡Hola! Acabo de leer el artículo sobre astronomía en News Feed. ¿Practicamos hoy en videollamada?",
    translated:
      "Hi! I just read the astronomy article in News Feed. Want to practice on a video call today?",
    captionOriginal: "Me encanta cómo explicaste esa frase.",
    captionTranslated: "I love how you explained that phrase.",
    draftWrong: "This are a great idea! I has teh notes ready.",
    draftFixed: "This is a great idea! I have the notes ready.",
    aiTone: "Friendly · Ready to send",
  },
  {
    id: "hi",
    label: "Hindi",
    nativeChip: "HI → EN",
    partner: "Aarav Verma",
    city: "Bengaluru · Native Hindi",
    initials: "AV",
    incoming:
      "नमस्ते! मैंने आज Language Studio में पाँच नए शब्द जोड़े। चलो थोड़ी देर अभ्यास करते हैं!",
    translated:
      "Hello! I added five new words in Language Studio today. Let's practice for a bit!",
    captionOriginal: "आपकी अंग्रेज़ी पहले से बहुत स्पष्ट है।",
    captionTranslated: "Your English is much clearer than before.",
    draftWrong: "I am agree! Let us practice for 20 minute.",
    draftFixed: "I agree! Let us practice for 20 minutes.",
    aiTone: "Polite · Grammar checked",
  },
  {
    id: "ja",
    label: "Japanese",
    nativeChip: "JA → EN",
    partner: "Haruka Sato",
    city: "Tokyo · Native Japanese",
    initials: "HS",
    incoming:
      "こんにちは！先ほど送った音声メモ、文字起こしして翻訳も試してみましたか？",
    translated:
      "Hello! Did you try transcribing and translating the voice note I sent earlier?",
    captionOriginal: "ゆっくり話してもらえますか？",
    captionTranslated: "Could you speak a little slower?",
    draftWrong: "Yes, teh transcript helped me to learns fast.",
    draftFixed: "Yes, the transcript helped me learn fast.",
    aiTone: "Clear · Concise rewrite",
  },
  {
    id: "fr",
    label: "French",
    nativeChip: "FR → EN",
    partner: "Camille Laurent",
    city: "Lyon · Native French",
    initials: "CL",
    incoming:
      "Salut ! On se retrouve dans le salon #pronunciation de la communauté ce soir ?",
    translated:
      "Hey! Should we meet in the community #pronunciation channel tonight?",
    captionOriginal: "Ton accent s’améliore chaque semaine.",
    captionTranslated: "Your accent gets better every week.",
    draftWrong: "Sounds good! Teh session starts at 7.",
    draftFixed: "Sounds good! The session starts at 7.",
    aiTone: "Warm · Natural phrasing",
  },
];

const WALLPAPERS = [
  {
    name: "Midnight",
    style: {
      background: "linear-gradient(145deg, #10131c 0%, #1c2238 100%)",
      color: "#eef2ff",
    },
    bubbleIn: "bg-white/10 text-white border border-white/10",
    bubbleOut: "bg-[#453bc5] text-white",
  },
  {
    name: "Ocean",
    style: {
      background: "linear-gradient(135deg, #123a54, #11575d 55%, #16344a)",
      color: "#ecfeff",
    },
    bubbleIn: "bg-white/15 text-white border border-white/15",
    bubbleOut: "bg-teal-500/85 text-slate-950 font-medium",
  },
  {
    name: "Twilight",
    style: {
      background: "linear-gradient(150deg, #22243b, #504073 52%, #75465f)",
      color: "#fdf4ff",
    },
    bubbleIn: "bg-white/15 text-white border border-white/15",
    bubbleOut: "bg-[#ea783f] text-white",
  },
];

export default function HeroConversationStage() {
  const [sceneIndex, setSceneIndex] = useState(0);
  const [wallpaperIndex, setWallpaperIndex] = useState(0);
  const [autoTranslate, setAutoTranslate] = useState(true);
  const [grammarFixed, setGrammarFixed] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [paused, setPaused] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  useEffect(() => {
    if (paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => {
      setSceneIndex((prev) => (prev + 1) % SCENES.length);
      setGrammarFixed((prev) => !prev);
    }, 4800);
    return () => clearInterval(timer);
  }, [paused]);

  const scene = SCENES[sceneIndex];
  const wallpaper = WALLPAPERS[wallpaperIndex];

  function handleMove(event) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: (-y * 5).toFixed(2), ry: (x * 6).toFixed(2) });
  }

  return (
    <div
      className="relative mx-auto w-full max-w-[36rem] sm:pt-10"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => {
        setPaused(false);
        setTilt({ rx: 0, ry: 0 });
      }}
      onPointerMove={handleMove}
    >
      {/* Floating live captions chip */}
      {showCaptions && (
        <div
          className="stage-float pointer-events-none absolute right-4 top-0 z-20 hidden items-center gap-2.5 rounded-2xl border border-base-content/15 bg-base-100/95 px-3.5 py-2 text-xs shadow-xl backdrop-blur-md sm:flex"
          aria-hidden="true"
        >
          <span className="flex h-6 items-end gap-0.5 text-primary">
            <span className="eq-bar eq-bar-1 h-4" />
            <span className="eq-bar eq-bar-2 h-5" />
            <span className="eq-bar eq-bar-3 h-3.5" />
            <span className="eq-bar eq-bar-4 h-5" />
          </span>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5 font-semibold text-base-content">
              <Video size={12} className="text-[#ea783f]" />
              Live Call Captions · 2/2 Consent
            </div>
            <p className="max-w-[15rem] truncate text-[11px] text-base-content/70">
              “{scene.captionTranslated}”
            </p>
          </div>
        </div>
      )}

      {/* Main interactive stage card */}
      <div
        className="stage-card overflow-hidden transition-transform duration-300 ease-out"
        style={{
          transform: `perspective(1100px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        }}
      >
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-content/10 bg-base-100 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="grid size-9 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">
              {scene.initials}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-semibold">{scene.partner}</p>
                <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-semibold text-success">
                  <span className="size-1.5 rounded-full bg-success" />
                  Online
                </span>
              </div>
              <p className="truncate text-[11px] text-base-content/60">
                {scene.city}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {WALLPAPERS.map((wp, index) => (
              <button
                key={wp.name}
                type="button"
                onClick={() => {
                  setPaused(true);
                  setWallpaperIndex(index);
                }}
                aria-label={`Preview ${wp.name} chat wallpaper`}
                aria-pressed={wallpaperIndex === index}
                title={`${wp.name} wallpaper`}
                className={`size-5 rounded-full border-2 transition-transform ${
                  wallpaperIndex === index
                    ? "scale-110 border-primary ring-2 ring-primary/30"
                    : "border-base-content/20 opacity-75 hover:opacity-100"
                }`}
                style={{ background: wp.style.background }}
              />
            ))}
          </div>
        </div>

        {/* Language tabs */}
        <div
          className="flex flex-wrap items-center gap-1.5 border-b border-base-content/10 bg-base-200/70 px-3 py-2"
          role="tablist"
          aria-label="Preview conversation language"
        >
          {SCENES.map((item, index) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={sceneIndex === index}
              onClick={() => {
                setPaused(true);
                setSceneIndex(index);
              }}
              className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                sceneIndex === index
                  ? "bg-primary text-primary-content shadow-sm"
                  : "text-base-content/75 hover:bg-base-300/70"
              }`}
            >
              {item.label}
            </button>
          ))}
          <span className="ml-auto hidden items-center gap-1 text-[11px] font-medium text-base-content/60 sm:inline-flex">
            <ShieldCheck size={13} className="text-success" />
            Local privacy guard
          </span>
        </div>

        {/* Chat surface preview */}
        <div
          className="stage-doodle-surface space-y-3 p-4 transition-colors duration-300"
          style={wallpaper.style}
        >
          {/* Incoming message */}
          <div key={scene.id} className="bubble-arrive max-w-[90%] space-y-1.5">
            <div
              className={`rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-sm shadow-sm ${wallpaper.bubbleIn}`}
            >
              <p className="leading-relaxed">{scene.incoming}</p>
            </div>

            {autoTranslate && (
              <div className="translation-scan is-scanning flex items-start gap-2 rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white/95 backdrop-blur-md">
                <Languages
                  size={14}
                  className="mt-0.5 shrink-0 text-[#ff975c]"
                />
                <div className="min-w-0 flex-1">
                  <span className="mr-1.5 rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                    {scene.nativeChip}
                  </span>
                  <span className="leading-relaxed">{scene.translated}</span>
                </div>
              </div>
            )}
          </div>

          {/* Outgoing bubble preview */}
          <div className="ml-auto flex max-w-[82%] flex-col items-end gap-1">
            <div
              className={`rounded-2xl rounded-br-sm px-3.5 py-2 text-sm shadow-sm ${wallpaper.bubbleOut}`}
            >
              <p className="leading-relaxed">
                {grammarFixed ? scene.draftFixed : "Sounds awesome — fixing my reply now!"}
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-white/75">
              <Volume2 size={11} />
              <span>Voice transcript · Read · 19:42</span>
            </div>
          </div>

          {/* Simulated typing / live grammar strip */}
          <div className="rounded-2xl border border-white/15 bg-black/35 p-3 text-xs text-white backdrop-blur-md">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-white/90">
                <WandSparkles size={13} className="text-[#ff975c]" />
                Grammar & AI Draft Review
              </span>
              <button
                type="button"
                onClick={() => {
                  setPaused(true);
                  setGrammarFixed((prev) => !prev);
                }}
                className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white transition hover:bg-white/25"
              >
                {grammarFixed ? (
                  <>
                    <Check size={12} className="text-emerald-300" />
                    Applied · Reset
                  </>
                ) : (
                  <>
                    <Sparkles size={12} className="text-[#ff975c]" />
                    Fix all (3)
                  </>
                )}
              </button>
            </div>

            {grammarFixed ? (
              <p className="flex items-center gap-1.5 text-emerald-200">
                <Check size={13} className="shrink-0" />
                <span>{scene.draftFixed}</span>
              </p>
            ) : (
              <p className="leading-relaxed text-white/90">
                {scene.id === "es" ? (
                  <>
                    This{" "}
                    <span className="underline decoration-sky-400 decoration-wavy underline-offset-4">
                      are
                    </span>{" "}
                    a great idea! I{" "}
                    <span className="underline decoration-sky-400 decoration-wavy underline-offset-4">
                      has
                    </span>{" "}
                    <span className="underline decoration-rose-400 decoration-wavy underline-offset-4">
                      teh
                    </span>{" "}
                    notes ready.
                  </>
                ) : (
                  <span className="underline decoration-sky-400 decoration-wavy underline-offset-4">
                    {scene.draftWrong}
                  </span>
                )}
              </p>
            )}
          </div>
        </div>

        {/* Interactive control dock */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-base-content/10 bg-base-100 px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setPaused(true);
                setAutoTranslate((prev) => !prev);
              }}
              aria-pressed={autoTranslate}
              className={`rounded-lg border px-2.5 py-1 font-medium transition ${
                autoTranslate
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-base-content/15 text-base-content/70 hover:bg-base-200"
              }`}
            >
              Auto-Translate: {autoTranslate ? "On" : "Off"}
            </button>
            <button
              type="button"
              onClick={() => {
                setPaused(true);
                setShowCaptions((prev) => !prev);
              }}
              aria-pressed={showCaptions}
              className={`rounded-lg border px-2.5 py-1 font-medium transition ${
                showCaptions
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-base-content/15 text-base-content/70 hover:bg-base-200"
              }`}
            >
              Call Captions: {showCaptions ? "On" : "Off"}
            </button>
          </div>
          <span className="flex items-center gap-1 text-[11px] text-base-content/60">
            <span className="flex gap-0.5" aria-hidden="true">
              <span className="typing-dot-1 size-1 rounded-full bg-primary" />
              <span className="typing-dot-2 size-1 rounded-full bg-primary" />
              <span className="typing-dot-3 size-1 rounded-full bg-primary" />
            </span>
            {scene.aiTone}
          </span>
        </div>
      </div>
    </div>
  );
}
