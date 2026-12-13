import { useState } from "react";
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
export default function StudioPage() {
  const [tab, setTab] = useState("vocabulary"),
    [text, setText] = useState("");
  const save = useSaveEntry();
  const word = words[new Date().getDay()];
  return (
    <Section title="Language Studio">
      <LearningProgress />
      <div className="panel space-y-2">
        <h2 className="text-sm font-semibold">Word of the day</h2>
        <p>
          <strong>{word[0]}</strong> · {word[1]}
        </p>
        <button
          className="btn btn-sm"
          disabled={save.isPending}
          onClick={() =>
            save.mutate({
              kind: "vocabulary",
              text: word.join(" — "),
              reference: word[0],
            })
          }
        >
          Save word
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {Object.entries({
          vocabulary: "Vocabulary notebook",
          grammar: "Grammar history",
          exercise: "Exercises",
          practice: "Conversation practice",
        }).map(([k, label]) => (
          <button
            key={k}
            aria-pressed={tab === k}
            className={`btn btn-sm ${tab === k ? "btn-primary" : ""}`}
            onClick={() => setTab(k)}
          >
            {label}
          </button>
        ))}
      </div>
      {tab !== "grammar" && (
        <div className="panel space-y-3">
          <label className="field">
            {tab === "vocabulary"
              ? "Word and meaning"
              : "Practice topic or recent mistake"}
            <textarea
              maxLength={4000}
              className="textarea textarea-bordered"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          {tab === "vocabulary" ? (
            <button
              className="btn btn-primary"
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
