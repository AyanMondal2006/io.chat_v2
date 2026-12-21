import { useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  Dumbbell,
  History,
  MessageSquare,
  Sparkles,
} from "lucide-react";
import LearningProgress from "../components/LearningProgress.jsx";
import Section from "../components/Section.jsx";
import EntryList from "../components/EntryList.jsx";
import AIReview from "../components/AIReview.jsx";
import { useSaveEntry } from "../lib/workspace.js";

const words = [
  ["clarify", "To make an idea easier to understand."],
  ["concise", "Brief and clear."],
  ["elaborate", "To give more detail."],
  ["confirm", "To verify that something is correct."],
  ["consider", "To think carefully about something."],
  ["reschedule", "To arrange a new time."],
  ["suggest", "To offer an idea for someone to consider."],
];

const tabs = [
  ["vocabulary", "Vocabulary notebook", BookOpen],
  ["grammar", "Grammar history", History],
  ["exercise", "Exercises", Dumbbell],
  ["practice", "Conversation practice", MessageSquare],
];

export default function StudioPage() {
  const [tab, setTab] = useState("vocabulary");
  const [text, setText] = useState("");
  const save = useSaveEntry();
  const word = words[new Date().getDay()];

  return (
    <Section
      eyebrow="Private learning workspace"
      title="Language Studio"
      subtitle="Build your personal vocabulary notebook, review accepted grammar fixes, and generate targeted AI practice."
    >
      <LearningProgress />

      {/* Word of the Day Hero Card */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/10 via-base-100 to-base-200/60 p-5 shadow-sm">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
            <Sparkles size={13} />
            Word of the day
          </span>
          <p className="text-lg">
            <strong className="text-xl font-bold capitalize tracking-tight">
              {word[0]}
            </strong>{" "}
            <span className="text-base-content/75">— {word[1]}</span>
          </p>
        </div>
        <button
          className="btn btn-primary btn-sm rounded-full"
          disabled={save.isPending}
          onClick={() =>
            save.mutate({
              kind: "vocabulary",
              text: word.join(" — "),
              reference: word[0],
            })
          }
        >
          <CheckCircle2 size={15} />
          Save word
        </button>
      </div>

      {/* Studio Tabs */}
      <div className="flex flex-wrap gap-2" role="tablist">
        {tabs.map(([k, label, Icon]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            aria-pressed={tab === k}
            className={`btn btn-sm rounded-full ${
              tab === k ? "btn-primary shadow-sm" : "btn-ghost border border-base-300"
            }`}
            onClick={() => setTab(k)}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>

      {tab !== "grammar" && (
        <div className="panel space-y-4">
          <label className="field">
            {tab === "vocabulary"
              ? "Word and meaning"
              : "Practice topic or recent mistake"}
            <textarea
              maxLength={4000}
              rows={3}
              placeholder={
                tab === "vocabulary"
                  ? "e.g. nuance — a subtle difference in meaning or expression"
                  : "Enter a topic, sentence, or grammar point you want to practice..."
              }
              className="textarea textarea-bordered rounded-xl"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          {tab === "vocabulary" ? (
            <button
              className="btn btn-primary rounded-xl"
              disabled={!text.trim() || save.isPending}
              onClick={() =>
                save.mutate(
                  { kind: tab, text },
                  { onSuccess: () => setText("") },
                )
              }
            >
              Save vocabulary
            </button>
          ) : (
            <AIReview
              key={tab}
              action={tab}
              text={text}
              useLabel="Mark exercise complete"
              onUse={
                tab === "exercise"
                  ? (value) =>
                      save.mutate({
                        kind: "exercise",
                        text: value.slice(0, 6000),
                      })
                  : undefined
              }
            />
          )}
        </div>
      )}

      {["grammar", "vocabulary"].includes(tab) && (
        <EntryList
          kind={tab}
          empty={
            tab === "grammar"
              ? "Enable grammar history in Settings to keep corrections you accept."
              : "Your vocabulary notebook is empty."
          }
        />
      )}
    </Section>
  );
}
