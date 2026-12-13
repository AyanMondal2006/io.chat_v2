import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { api, errorMessage } from "../lib/workspace.js";

export default function NewsBriefing({ articles }) {
  const [consent, setConsent] = useState(false);
  const digest = articles.map((a) => a.title).join("\n");
  const result = useMutation({
    mutationFn: () =>
      api("post", "/news/briefing", {
        consent: true,
        headlines: articles.map((a) => a.title),
      }),
  });
  return (
    <details className="panel">
      <summary className="cursor-pointer font-semibold">Daily briefing</summary>
      <div className="mt-3 space-y-2">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => {
              setConsent(e.target.checked);
              result.reset();
            }}
          />{" "}
          Let AI select up to five headlines from this page
        </label>
        <button
          className="btn btn-sm"
          disabled={!consent || result.isPending || !articles.length}
          onClick={() => result.mutate(digest)}
        >
          {result.isPending ? "Selecting…" : "Generate briefing"}
        </button>
        {result.isError && <p role="alert">{errorMessage(result.error)}</p>}
        {consent && result.variables === digest && result.data && (
          <div>
            <p className="text-xs">
              AI-selected headlines · original publisher wording
            </p>
            <ul className="list-disc pl-5">
              {result.data.indices.map((i) => (
                <li key={i}>
                  <a
                    className="link"
                    target="_blank"
                    rel="noreferrer"
                    href={articles[i].url}
                  >
                    {articles[i].title}
                  </a>{" "}
                  · {articles[i].source}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </details>
  );
}
