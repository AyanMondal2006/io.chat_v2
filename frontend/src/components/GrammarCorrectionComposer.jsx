import { Fragment, useState, useEffect, useRef, useCallback } from "react";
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
  const [state, setState] = useState(null);
  const pending = useRef(null);
  const check = useCallback(
    (mode) => {
      pending.current?.abort();
      const controller = new AbortController();
      pending.current = controller;
      const timer = setTimeout(
        async () => {
          setState({ text, pending: true });
          try {
            const review = await request(text, mode, controller.signal);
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
        mode === "manual" ? 0 : 700,
      );
      controller.signal.addEventListener("abort", () => clearTimeout(timer));
    },
    [request, text],
  );

  useEffect(() => {
    if (enabled && text.trim() && text.length <= 5000) check("auto");
    return () => pending.current?.abort();
  }, [text, enabled, check]);

  const visible = state?.text === text ? state : null;
  const review = visible?.review;
  const issues = review?.issues || [];
  const active =
    issues.find((issue) => issue.offset === visible?.selected) || issues[0];
  const fixes = issues.filter(
    (issue) => issue.canApply !== false && issue.suggestions.length,
  );
  const revised = fixes.reduceRight(
    (draft, issue) =>
      draft.slice(0, issue.offset) +
      issue.suggestions[0] +
      draft.slice(issue.offset + issue.length),
    text,
  );

  function ignore() {
    const remaining = issues.filter((issue) => issue !== active);
    setState(
      remaining.length
        ? { text, review: { ...review, issues: remaining } }
        : null,
    );
  }

  function accept(changes, choice) {
    const next =
      choice === undefined
        ? revised
        : text.slice(0, active.offset) +
          choice +
          text.slice(active.offset + active.length);
    if (next === text) return;
    apply(text, next, changes);
    // Keep independent suggestions usable after an edit, without sending a
    // second manual request. Offsets refer to the original, unedited draft.
    const remaining = issues
      .filter((issue) => !changes.includes(issue))
      .filter(
        (issue) =>
          !changes.some((change) => {
            const [left, right] =
              issue.offset < change.offset ? [issue, change] : [change, issue];
            return (
              !left.spelling &&
              !right.spelling &&
              !text.slice(left.offset + left.length, right.offset).trim()
            );
          }),
      )
      .map((issue) => ({
        ...issue,
        offset: changes.reduce(
          (offset, change) =>
            change.offset < issue.offset
              ? offset +
                (choice ?? change.suggestions[0]).length -
                change.length
              : offset,
          issue.offset,
        ),
      }));
    setState(
      remaining.length
        ? { text: next, review: { ...review, issues: remaining } }
        : null,
    );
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
              setState(null);
            }}
          />
          Auto-check English
        </label>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          disabled={!text.trim() || text.length > 5000 || visible?.pending}
          onClick={() => check("manual")}
        >
          Check with LanguageTool
        </button>
      </div>
      <p className="text-xs opacity-75">
        Auto-check uses your configured grammar service or basic English rules.
        A manual check sends this draft to{" "}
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
          !issues.length &&
          ` ${review.provider} found no suggestions.`}
      </div>
      {active && (
        <div className="mt-2 space-y-2 text-sm">
          <div className="flex flex-wrap justify-between gap-2 text-xs">
            <span>
              {review.provider} · {issues.length}{" "}
              {issues.length === 1 ? "suggestion" : "suggestions"}
            </span>
            <span>Red for spelling · Blue for grammar</span>
          </div>
          <div
            className="whitespace-pre-wrap break-words rounded-xl bg-base-200 p-3 leading-7"
            aria-label="Draft review"
          >
            {issues.map((issue, i) => (
              <Fragment key={issue.offset}>
                {text.slice(
                  i ? issues[i - 1].offset + issues[i - 1].length : 0,
                  issue.offset,
                )}
                <button
                  type="button"
                  className={`rounded text-left underline decoration-wavy underline-offset-4 aria-pressed:bg-primary/15 ${issue.spelling ? "decoration-red-500" : "decoration-blue-500"}`}
                  aria-pressed={issue === active}
                  aria-label={`Review ${issue.originalText || "insertion"} at character ${issue.offset + 1}`}
                  onClick={() => setState({ ...state, selected: issue.offset })}
                >
                  {issue.originalText.trim() ? issue.originalText : "⁺"}
                </button>
              </Fragment>
            ))}
            {text.slice(issues.at(-1).offset + issues.at(-1).length)}
          </div>
          <p>{active.message}</p>
          <div className="flex flex-wrap items-center gap-2">
            {active.suggestions.map((value) => (
              <button
                key={value}
                type="button"
                className="btn btn-sm btn-outline"
                onClick={() => accept([active], value)}
              >
                {value || "Remove"}
              </button>
            ))}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={ignore}
            >
              Ignore suggestion
            </button>
          </div>
          {fixes.length < issues.length && (
            <p className="text-xs opacity-75">
              Choose ambiguous or related changes individually.
            </p>
          )}
          {fixes.length > 0 && (
            <p className="whitespace-pre-wrap break-words">
              <strong>Preview </strong>
              {revised}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {fixes.length > 0 && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => accept(fixes)}
              >
                {issues.length > 1
                  ? `Fix all (${fixes.length})`
                  : "Use revised draft"}
              </button>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setState(null)}
            >
              Keep original
            </button>
          </div>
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
