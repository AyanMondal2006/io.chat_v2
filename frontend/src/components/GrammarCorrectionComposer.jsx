import { useState, useEffect } from "react";
import { useMessageComposerController, useStateStore } from "stream-chat-react";
import { correctEnglishMessage } from "../lib/api.js";

import useAuthUser from "../hooks/useAuthUser.js";
import { useSaveEntry } from "../lib/workspace.js";
const selectText = (state) => ({ text: state.text });

export function GrammarReview({
  text,
  apply,
  request = correctEnglishMessage,
}) {
  const [enabled, setEnabled] = useState(false);
  const [manual, setManual] = useState(null);
  const [state, setState] = useState(null);
  const [dismissed, setDismissed] = useState(null);
  const manualCheck = manual?.text === text ? manual : null;

  useEffect(() => {
    if ((!enabled && !manualCheck) || !text.trim() || text.length > 5000)
      return;
    const controller = new AbortController();
    const timer = setTimeout(
      async () => {
        setState({ text, pending: true });
        try {
          const review = await request(
            text,
            manualCheck ? "manual" : "auto",
            controller.signal,
          );
          if (!controller.signal.aborted) setState({ text, review });
        } catch (error) {
          if (!controller.signal.aborted)
            setState({
              text,
              error:
                error.response?.data?.message ||
                "Grammar check unavailable. You can still edit and send your draft.",
            });
        }
      },
      manualCheck ? 0 : 700,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text, enabled, manualCheck, request]);

  const visible =
    (enabled || manualCheck) && state?.text === text && state !== dismissed
      ? state
      : null;
  const review = visible?.review;
  function ignore(issue) {
    const issues = review.issues.filter((i) => i !== issue);
    const correctedText = [...issues]
      .reverse()
      .reduce(
        (draft, i) =>
          draft.slice(0, i.offset) +
          (i.suggestions[0] ?? i.originalText) +
          draft.slice(i.offset + i.length),
        text,
      );
    if (!issues.length) {
      setDismissed(state);
      return;
    }
    setState({
      text,
      review: {
        ...review,
        issues,
        correctedText,
        hasCorrections: correctedText !== text,
      },
    });
  }
  function accept(updated, accepted = review?.issues || []) {
    apply(text, updated, accepted);
    setDismissed(state);
    setManual(null);
  }
  return (
    <section aria-label="Grammar assistant" className="writing-review">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            className="toggle toggle-primary toggle-sm"
            checked={enabled}
            onChange={(e) => {
              setEnabled(e.target.checked);
              setManual(null);
              setState(null);
            }}
          />{" "}
          Auto-check English
        </label>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          disabled={!text.trim() || text.length > 5000 || visible?.pending}
          onClick={() => {
            setDismissed(null);
            setManual({ text });
          }}
        >
          Check with LanguageTool
        </button>
      </div>
      <p className="text-xs opacity-75">
        Enable to analyze drafts on the configured grammar service. A one-time
        check uses{" "}
        <a
          className="link"
          href="https://languagetool.org/"
          target="_blank"
          rel="noreferrer"
        >
          LanguageTool
        </a>
        .
      </p>
      <div role="status" className="text-sm">
        {visible?.pending && "Checking…"}
        {visible?.error}
        {review?.warning}
        {text.length > 5000 &&
          " Grammar checks support up to 5,000 characters."}
        {review &&
          !review.issues.length &&
          ` ${review.provider} found no suggestions.`}
      </div>
      {review?.issues.length > 0 && (
        <div className="mt-2 space-y-2">
          {review.issues.map((issue, i) => (
            <div key={i} className="rounded-lg bg-base-200 p-2 text-sm">
              <mark>{issue.originalText || "Insertion"}</mark> · {issue.message}
              <div className="flex flex-wrap gap-1">
                {issue.suggestions.map((value) => (
                  <button
                    type="button"
                    key={value}
                    className="btn btn-xs btn-outline mt-1"
                    onClick={() =>
                      accept(
                        text.slice(0, issue.offset) +
                          value +
                          text.slice(issue.offset + issue.length),
                        [issue],
                      )
                    }
                  >
                    {value || "Remove"}
                  </button>
                ))}
                <button
                  type="button"
                  className="btn btn-ghost btn-xs mt-1"
                  onClick={() => ignore(issue)}
                >
                  Ignore suggestion
                </button>
              </div>
            </div>
          ))}
          <p className="whitespace-pre-wrap text-sm">{review.correctedText}</p>
          <button
            type="button"
            className="btn btn-primary btn-sm mr-2"
            disabled={!review.hasCorrections}
            onClick={() => accept(review.correctedText)}
          >
            Use revised draft
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setDismissed(state)}
          >
            Keep original
          </button>
        </div>
      )}
    </section>
  );
}

export default function GrammarCorrectionComposer() {
  const { authUser } = useAuthUser();
  const save = useSaveEntry();
  const { textComposer } = useMessageComposerController();
  const { text } = useStateStore(textComposer.state, selectText);
  return (
    <GrammarReview
      text={text || ""}
      apply={(snapshot, next, issues) => {
        if (textComposer.text !== snapshot) return;
        textComposer.setText(next);
        if (authUser?.preferences?.learnHistory)
          save.mutate({
            kind: "grammar",
            categories: issues.map((i) => i.category || "Grammar").slice(0, 20),
            text: (snapshot + " → " + next).slice(0, 6000),
          });
      }}
    />
  );
}
