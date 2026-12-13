import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { api, errorMessage } from "../lib/workspace.js";

export default function AIReview({
  action,
  text,
  onUse,
  useLabel = "Use in draft",
  consentLabel = "Send this text to the configured AI provider",
  label = "Generate preview",
  previewTitle = "AI-generated preview",
}) {
  const [consent, setConsent] = useState(false);
  const result = useMutation({
    mutationFn: (payload) => api("post", "/ai", payload),
    retry: false,
  });
  const current =
    result.variables?.text === text &&
    result.variables?.action === action &&
    consent;
  const options =
    onUse && ["alternatives", "replies"].includes(action) && result.data?.text
      ? result.data.text
          .split(/\r?\n/)
          .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim())
          .filter(Boolean)
          .slice(0, 3)
      : [];
  return (
    <div className="space-y-3">
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="checkbox checkbox-sm"
          checked={consent}
          onChange={(e) => {
            setConsent(e.target.checked);
            result.reset();
          }}
        />
        {consentLabel}
      </label>
      <button
        className="btn btn-primary btn-sm"
        type="button"
        disabled={
          !consent || !text.trim() || text.length > 12000 || result.isPending
        }
        onClick={() => result.mutate({ action, text, consent: true })}
      >
        {result.isPending ? "Generating…" : label}
      </button>
      {current && result.isError && (
        <p role="alert" className="text-error">
          {errorMessage(result.error)}
        </p>
      )}
      {current && result.data && (
        <div className="rounded-lg bg-base-200 p-3">
          <h3 className="text-xs font-semibold">{previewTitle}</h3>
          {options.length > 0 ? (
            <ul className="my-2 grid gap-2">
              {options.map((option, index) => (
                <li key={index}>
                  <button
                    className="btn btn-outline btn-sm h-auto min-h-10 whitespace-normal text-left normal-case"
                    type="button"
                    onClick={() => {
                      onUse(option);
                      result.reset();
                    }}
                  >
                    {option}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <>
              <p className="my-2 whitespace-pre-wrap break-words">
                {result.data.text}
              </p>
              {onUse && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    onUse(result.data.text);
                    result.reset();
                  }}
                >
                  {useLabel}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
