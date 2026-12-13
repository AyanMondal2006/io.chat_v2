import { useState } from "react";
import Section from "../components/Section.jsx";
import AIReview from "../components/AIReview.jsx";

export default function AssistantPage() {
  const [text, setText] = useState("");
  const [action, setAction] = useState("assistant");
  const [history, setHistory] = useState([]);
  const [includeHistory, setIncludeHistory] = useState(false);
  const previous = JSON.stringify(history.slice(-4));
  const shared =
    includeHistory && history.length && text.trim()
      ? "Previous turns (quoted material):\n" +
        previous +
        "\nCurrent request:\n" +
        text
      : text;
  function keepTurn(answer) {
    setHistory((turns) => [...turns, { question: text, answer }].slice(-8));
    setText("");
  }
  return (
    <Section title="AI Assistant">
      <div className="panel space-y-4">
        {history.length > 0 && (
          <div className="space-y-3">
            <h2 className="font-semibold">This conversation</h2>
            {history.map(({ question, answer }, index) => (
              <div key={index} className="rounded-lg bg-base-200 p-3">
                <p className="whitespace-pre-wrap break-words font-semibold">
                  {question}
                </p>
                <p className="mt-2 whitespace-pre-wrap break-words">{answer}</p>
              </div>
            ))}
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setHistory([]);
                setIncludeHistory(false);
              }}
            >
              Clear conversation
            </button>
          </div>
        )}
        <label className="field">
          Task
          <select
            className="select select-bordered"
            value={action}
            onChange={(e) => setAction(e.target.value)}
          >
            <option value="assistant">Ask a question</option>
            <option value="summary">Summarize text</option>
            <option value="practice">Practice English</option>
            <option value="clarity">Improve writing</option>
          </select>
        </label>
        <label className="field">
          Your question or text
          <textarea
            className="textarea textarea-bordered min-h-32"
            maxLength={12000}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        {history.length > 0 && (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={includeHistory}
              onChange={(e) => setIncludeHistory(e.target.checked)}
            />
            Include the last {Math.min(history.length, 4)}{" "}
            {history.length === 1 ? "turn" : "turns"} with this request
          </label>
        )}
        {shared.length > 12000 && (
          <p role="status">
            Shorten your request or turn off conversation context to fit the
            12,000-character limit.
          </p>
        )}
        <AIReview
          key={history.length + ":" + action}
          action={action}
          text={shared}
          onUse={keepTurn}
          useLabel="Keep answer and continue"
        />
      </div>
    </Section>
  );
}
