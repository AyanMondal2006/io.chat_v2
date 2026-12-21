import { CheckCircle2, EyeOff, KeyRound, Lock, ShieldCheck } from "lucide-react";

const PILLARS = [
  {
    icon: CheckCircle2,
    title: "Explicit Opt-In for AI & Translation",
    desc: "Drafts, voice notes, assistant prompts, and news excerpts are never sent to AI models or translation providers without your explicit checkbox consent or manual click.",
  },
  {
    icon: EyeOff,
    title: "Browser-Local Privacy Hints",
    desc: "Scans for OTPs, passwords, IP/punycode URLs, repeated spam links, and urgent scam patterns right inside your browser—nothing leaves your device for safety checks.",
  },
  {
    icon: Lock,
    title: "Server-Verified Friends & Blocks",
    desc: "Every two-person Stream chat room and video call validates mutual friendship and block lists on the backend before provisioning room access.",
  },
  {
    icon: KeyRound,
    title: "Full Ownership & Portability",
    desc: "Export your complete account archive in NDJSON anytime, request Stream communication exports, or permanently queue full account & data removal.",
  },
];

export default function PrivacyArchitecture() {
  return (
    <section
      id="privacy"
      aria-labelledby="privacy-heading"
      className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
    >
      <div className="relative overflow-hidden rounded-3xl border border-base-content/15 bg-base-200/70 p-6 sm:p-10">
        <div className="grid gap-10 lg:grid-cols-[1.05fr_1fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-success/30 bg-success/10 px-3 py-1 text-xs font-semibold text-success">
              <ShieldCheck size={14} />
              Consent-First Architecture
            </span>
            <h2
              id="privacy-heading"
              className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl"
            >
              AI power without silent surveillance.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-base-content/75">
              io.chat separates real-time messaging, browser-local protection,
              and explicit opt-in intelligence—so you stay in control of every
              word you share.
            </p>

            {/* Animated SVG signal-flow schematic */}
            <div className="mt-7 rounded-2xl border border-base-content/10 bg-base-100/80 p-4">
              <svg
                viewBox="0 0 560 150"
                className="h-auto w-full text-base-content"
                role="img"
                aria-label="Data flow from your browser through local safety checks and explicit consent gates"
              >
                <defs>
                  <linearGradient id="pulseGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#453bc5" />
                    <stop offset="55%" stopColor="#7c6cf8" />
                    <stop offset="100%" stopColor="#ea783f" />
                  </linearGradient>
                </defs>
                {/* Paths */}
                <path
                  d="M115 75 C165 75, 175 38, 225 38"
                  fill="none"
                  stroke="url(#pulseGrad)"
                  strokeWidth="2.4"
                  className="signal-path"
                />
                <path
                  d="M115 75 C165 75, 175 112, 225 112"
                  fill="none"
                  stroke="url(#pulseGrad)"
                  strokeWidth="2.4"
                  className="signal-path"
                />
                <path
                  d="M345 38 C390 38, 398 38, 438 38"
                  fill="none"
                  stroke="url(#pulseGrad)"
                  strokeWidth="2.4"
                  className="signal-path"
                />
                <path
                  d="M345 112 C390 112, 398 112, 438 112"
                  fill="none"
                  stroke="url(#pulseGrad)"
                  strokeWidth="2.4"
                  className="signal-path"
                />

                {/* Nodes */}
                <g>
                  <rect
                    x="10"
                    y="48"
                    width="105"
                    height="54"
                    rx="12"
                    fill="currentColor"
                    fillOpacity="0.07"
                    stroke="currentColor"
                    strokeOpacity="0.22"
                  />
                  <text
                    x="62"
                    y="72"
                    textAnchor="middle"
                    fill="currentColor"
                    fontSize="12"
                    fontWeight="700"
                  >
                    Your Draft
                  </text>
                  <text
                    x="62"
                    y="89"
                    textAnchor="middle"
                    fill="currentColor"
                    fillOpacity="0.65"
                    fontSize="10"
                  >
                    Browser Local
                  </text>
                </g>

                <g>
                  <rect
                    x="225"
                    y="12"
                    width="120"
                    height="52"
                    rx="12"
                    fill="#453bc5"
                    fillOpacity="0.14"
                    stroke="#7c6cf8"
                    strokeOpacity="0.55"
                  />
                  <text
                    x="285"
                    y="35"
                    textAnchor="middle"
                    fill="currentColor"
                    fontSize="11.5"
                    fontWeight="700"
                  >
                    Consent Gate
                  </text>
                  <text
                    x="285"
                    y="51"
                    textAnchor="middle"
                    fill="currentColor"
                    fillOpacity="0.7"
                    fontSize="10"
                  >
                    Opt-in per request
                  </text>
                </g>

                <g>
                  <rect
                    x="225"
                    y="86"
                    width="120"
                    height="52"
                    rx="12"
                    fill="#10b981"
                    fillOpacity="0.12"
                    stroke="#10b981"
                    strokeOpacity="0.5"
                  />
                  <text
                    x="285"
                    y="109"
                    textAnchor="middle"
                    fill="currentColor"
                    fontSize="11.5"
                    fontWeight="700"
                  >
                    Friend & Block
                  </text>
                  <text
                    x="285"
                    y="125"
                    textAnchor="middle"
                    fill="currentColor"
                    fillOpacity="0.7"
                    fontSize="10"
                  >
                    Verified on API
                  </text>
                </g>

                <g>
                  <rect
                    x="438"
                    y="12"
                    width="112"
                    height="52"
                    rx="12"
                    fill="#ea783f"
                    fillOpacity="0.14"
                    stroke="#ea783f"
                    strokeOpacity="0.5"
                  />
                  <text
                    x="494"
                    y="35"
                    textAnchor="middle"
                    fill="currentColor"
                    fontSize="11"
                    fontWeight="700"
                  >
                    AI / Translate
                  </text>
                  <text
                    x="494"
                    y="51"
                    textAnchor="middle"
                    fill="currentColor"
                    fillOpacity="0.7"
                    fontSize="10"
                  >
                    Azure · Libre · LT
                  </text>
                </g>

                <g>
                  <rect
                    x="438"
                    y="86"
                    width="112"
                    height="52"
                    rx="12"
                    fill="currentColor"
                    fillOpacity="0.07"
                    stroke="currentColor"
                    strokeOpacity="0.22"
                  />
                  <text
                    x="494"
                    y="109"
                    textAnchor="middle"
                    fill="currentColor"
                    fontSize="11"
                    fontWeight="700"
                  >
                    Stream Room
                  </text>
                  <text
                    x="494"
                    y="125"
                    textAnchor="middle"
                    fill="currentColor"
                    fillOpacity="0.7"
                    fontSize="10"
                  >
                    Scoped Token
                  </text>
                </g>
              </svg>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-base-content/10 bg-base-100/90 p-5"
                >
                  <span className="inline-grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                    <Icon size={19} />
                  </span>
                  <h3 className="mt-3.5 text-base font-bold tracking-tight">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-base-content/75">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
