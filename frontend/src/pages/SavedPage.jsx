import { useState } from "react";
import { CheckSquare, Link2, Plus, Search, StickyNote } from "lucide-react";
import Section from "../components/Section.jsx";
import EntryList from "../components/EntryList.jsx";
import { useSaveEntry } from "../lib/workspace.js";

const createTypes = [
  ["note", "Note", StickyNote],
  ["task", "Task", CheckSquare],
  ["link", "Link", Link2],
];

export default function SavedPage() {
  const [kind, setKind] = useState("note");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [due, setDue] = useState("");
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const save = useSaveEntry();

  return (
    <Section
      eyebrow="Personal workspace"
      title="Saved Messages"
      subtitle="Keep private notes, tasks with reminders, links, saved chat messages, transcripts, and bookmarked news."
    >
      <form
        className="panel grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(
            {
              kind,
              text,
              url: kind === "link" ? url : undefined,
              dueAt:
                kind === "task" && due
                  ? new Date(due).toISOString()
                  : undefined,
            },
            {
              onSuccess: () => {
                setText("");
                setUrl("");
                setDue("");
              },
            },
          );
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="field flex-1 sm:max-w-xs">
            <span>New item</span>
            <select
              className="select select-bordered select-sm rounded-xl"
              value={kind}
              onChange={(e) => setKind(e.target.value)}
            >
              {["note", "task", "link"].map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </label>
          <div className="flex gap-1.5" aria-hidden="true">
            {createTypes.map(([k, label, Icon]) => (
              <button
                key={k}
                type="button"
                tabIndex={-1}
                onClick={() => setKind(k)}
                className={`btn btn-xs rounded-full ${
                  kind === k ? "btn-primary" : "btn-ghost"
                }`}
              >
                <Icon size={13} />
                {label}
              </button>
            ))}
          </div>
        </div>

        <textarea
          aria-label="Item text"
          placeholder={
            kind === "task"
              ? "What do you want to remember to do?"
              : kind === "link"
                ? "Describe this link..."
                : "Write a private note..."
          }
          className="textarea textarea-bordered rounded-xl"
          rows={3}
          maxLength={6000}
          required
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        {kind === "link" && (
          <input
            aria-label="URL"
            type="url"
            placeholder="https://example.com"
            required
            className="input input-bordered rounded-xl"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        )}
        {kind === "task" && (
          <label className="field sm:max-w-xs">
            Due date
            <input
              type="datetime-local"
              className="input input-bordered rounded-xl"
              value={due}
              onChange={(e) => setDue(e.target.value)}
            />
          </label>
        )}
        <button
          className="btn btn-primary justify-self-start rounded-xl"
          disabled={save.isPending || !text.trim()}
        >
          <Plus size={16} />
          Save item
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-base-300 bg-base-200/50 p-3">
        <label className="input input-bordered flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-base-100">
          <Search size={16} className="shrink-0 text-base-content/50" />
          <input
            className="min-w-0 grow bg-transparent outline-none"
            type="search"
            aria-label="Search saved content"
            placeholder="Search saved content"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            maxLength={100}
          />
        </label>
        <select
          className="select select-bordered rounded-xl"
          aria-label="Filter saved items"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">All items</option>
          {[
            "note",
            "task",
            "link",
            "message",
            "article",
            "vocabulary",
            "grammar",
            "exercise",
            "call",
          ].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </div>
      <EntryList kind={filter} search={search} />
    </Section>
  );
}
