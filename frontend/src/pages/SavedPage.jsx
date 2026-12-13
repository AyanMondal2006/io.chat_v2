import { useState } from "react";
import Section from "../components/Section.jsx";
import EntryList from "../components/EntryList.jsx";
import { useSaveEntry } from "../lib/workspace.js";

export default function SavedPage() {
  const [kind, setKind] = useState("note"),
    [text, setText] = useState(""),
    [url, setUrl] = useState(""),
    [due, setDue] = useState("");
  const [filter, setFilter] = useState(""),
    [search, setSearch] = useState("");
  const save = useSaveEntry();
  return (
    <Section title="Saved Messages">
      <form
        className="panel grid gap-3"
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
        <label className="field">
          New item
          <select
            className="select select-bordered"
            value={kind}
            onChange={(e) => setKind(e.target.value)}
          >
            {["note", "task", "link"].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <textarea
          aria-label="Item text"
          className="textarea textarea-bordered"
          maxLength={6000}
          required
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        {kind === "link" && (
          <input
            aria-label="URL"
            type="url"
            required
            className="input input-bordered"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        )}
        {kind === "task" && (
          <label className="field">
            Due date
            <input
              type="datetime-local"
              className="input input-bordered"
              value={due}
              onChange={(e) => setDue(e.target.value)}
            />
          </label>
        )}
        <button
          className="btn btn-primary justify-self-start"
          disabled={save.isPending || !text.trim()}
        >
          Save item
        </button>
      </form>
      <div className="flex flex-wrap gap-2">
        <input
          className="input input-bordered"
          type="search"
          aria-label="Search saved content"
          placeholder="Search saved content"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          maxLength={100}
        />
        <select
          className="select select-bordered"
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
