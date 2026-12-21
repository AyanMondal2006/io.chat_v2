import { useState } from "react";
import { useLocation } from "react-router";
import {
  useChannelStateContext,
  useMessageComposerController,
  useStateStore,
} from "stream-chat-react";
import { useMutation } from "@tanstack/react-query";
import { translateMessage } from "../lib/api.js";
import { errorMessage } from "../lib/workspace.js";
import useAuthUser from "../hooks/useAuthUser.js";
import AIReview from "./AIReview.jsx";
import { privacyHint } from "../lib/privacyHints.js";

const choices = {
  grammar: "Fix grammar",
  clarity: "Improve clarity",
  professional: "Make professional",
  friendly: "Make friendly",
  polite: "Make polite",
  concise: "Make concise",
  expand: "Expand message",
  simplify: "Simplify English",
  alternatives: "Alternative versions",
  translate: "Translate draft",
  replies: "Suggest replies",
  summary: "Summarize recent messages",
};
const select = (s) => ({ text: s.text });
export default function WritingTools({ unreadAtOpen, open }) {
  const { authUser } = useAuthUser();
  const { textComposer } = useMessageComposerController();
  const { text = "" } = useStateStore(textComposer.state, select);
  const { channel } = useChannelStateContext();
  const [action, setAction] = useState("grammar");
  const [context, setContext] = useState("");
  const { state } = useLocation();
  const [usedShare, setUsedShare] = useState(null);
  const target = authUser.preferences?.language || "hi";
  const translated = useMutation({
    mutationFn: (snapshot) => translateMessage(snapshot, target),
  });
  const applyDraft = (value) => {
    if (textComposer.text === text) textComposer.setText(value);
  };
  const usesConversation = ["summary", "replies"].includes(action);
  const source = usesConversation ? context : text;
  function reviewContext(unreadOnly) {
    const rows = channel.state.messages.filter((m) => {
      if (m.deleted_at || m.deleted_for_me || m.type === "deleted" || !m.text)
        return false;
      if (!unreadOnly) return true;
      const created = new Date(m.created_at).getTime();
      return (
        m.user?.id !== authUser._id &&
        created > new Date(unreadAtOpen.since).getTime() &&
        created <= unreadAtOpen.until.getTime()
      );
    });
    setContext(
      rows
        .slice(unreadOnly ? -unreadAtOpen.count : -20)
        .map((m) => (m.user?.name || "Participant") + ": " + m.text)
        .join("\n")
        .slice(-12000),
    );
  }
  const hint = authUser.preferences?.privacyHints && privacyHint(text);
  return (
    <div className="shrink-0">
      {hint && (
        <p role="status" className="px-3 text-warning">
          {hint}
        </p>
      )}
      {state?.draft && usedShare !== state.draft && (
        <div className="panel text-sm">
          <p className="break-words">{state.draft}</p>
          <button
            className="btn btn-sm"
            onClick={() => {
              applyDraft(text ? text + "\n" + state.draft : state.draft);
              setUsedShare(state.draft);
            }}
          >
            Add to draft
          </button>
        </div>
      )}
      {open && (
        <section className="writing-review">
          <h3 className="text-sm font-semibold">Writing tools</h3>
          <select
            className="select select-bordered select-sm"
            aria-label="Writing action"
            value={action}
            onChange={(e) => setAction(e.target.value)}
          >
            {Object.entries(choices).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          {usesConversation && (
            <div className="space-y-1">
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => reviewContext(false)}
              >
                Review last 20 messages
              </button>
              {unreadAtOpen && (
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => reviewContext(true)}
                >
                  Review loaded unread messages
                </button>
              )}
              <textarea
                className="textarea textarea-bordered block w-full"
                aria-label="Context to share"
                value={context}
                onChange={(e) => setContext(e.target.value)}
                maxLength={12000}
              />
            </div>
          )}
          {action === "translate" ? (
            <div>
              <button
                className="btn btn-sm"
                disabled={!text.trim() || translated.isPending}
                onClick={() => translated.mutate(text)}
              >
                Translate draft to {target}
              </button>
              {translated.isError && (
                <p role="alert">{errorMessage(translated.error)}</p>
              )}
              {translated.data && translated.variables === text && (
                <div>
                  <p>{translated.data.translatedText}</p>
                  <button
                    className="btn btn-xs"
                    onClick={() => applyDraft(translated.data.translatedText)}
                  >
                    Use in draft
                  </button>
                </div>
              )}
            </div>
          ) : (
            <AIReview
              key={action}
              action={action}
              text={source}
              consentLabel={
                action === "grammar"
                  ? "Send this draft to the AI provider for a contextual grammar review"
                  : undefined
              }
              onUse={action === "summary" ? undefined : applyDraft}
            />
          )}
        </section>
      )}
    </div>
  );
}
