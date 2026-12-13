import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import AIReview from "./AIReview.jsx";
import { api, errorMessage, useSaveEntry } from "../lib/workspace.js";
import { translateMessage } from "../lib/api.js";

export default function VoiceTools({ message, target }) {
  const [consent, setConsent] = useState(false);
  const transcript = useMutation({
    mutationFn: () =>
      api("post", "/chat/voice-transcript", {
        messageId: message.id,
        consent: true,
      }),
  });
  const translate = useMutation({
    mutationFn: () => translateMessage(transcript.data.text, target),
  });
  const save = useSaveEntry();
  return (
    <details className="writing-review">
      <summary className="cursor-pointer text-sm">Voice note tools</summary>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
        />{" "}
        Send my voice note to the configured transcription service
      </label>
      <button
        className="btn btn-sm"
        disabled={!consent || transcript.isPending}
        onClick={() => transcript.mutate()}
      >
        {transcript.isPending ? "Transcribing…" : "Transcribe"}
      </button>
      {transcript.isError && (
        <p role="alert">{errorMessage(transcript.error)}</p>
      )}
      {consent && transcript.data && (
        <div className="space-y-2">
          <p className="whitespace-pre-wrap">{transcript.data.text}</p>
          <button
            className="btn btn-xs"
            disabled={save.isPending}
            onClick={() =>
              save.mutate({
                kind: "message",
                text: transcript.data.text,
                reference: "transcript:" + message.id,
              })
            }
          >
            Save searchable transcript
          </button>
          <button
            className="btn btn-xs"
            disabled={translate.isPending}
            onClick={() => translate.mutate()}
          >
            Translate transcript to {target}
          </button>
          {translate.isError && (
            <p role="alert">{errorMessage(translate.error)}</p>
          )}
          {translate.data && <p>{translate.data.translatedText}</p>}
          <AIReview action="summary" text={transcript.data.text} />
        </div>
      )}
    </details>
  );
}
