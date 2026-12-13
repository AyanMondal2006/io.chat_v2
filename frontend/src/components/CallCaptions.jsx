import { useEffect, useRef, useState } from "react";
import { useCall, useCallStateHooks } from "@stream-io/video-react-sdk";
import { translateMessage } from "../lib/api.js";

const topic = "iochat-captions";
const languageChoices = [
  ["en-US", "English"],
  ["hi-IN", "Hindi"],
  ["fr-FR", "French"],
  ["es-ES", "Spanish"],
  ["de-DE", "German"],
  ["ja-JP", "Japanese"],
];
export function CaptionSession({ call, peer, microphone, target }) {
  const [agreed, setAgreed] = useState(false),
    [remote, setRemote] = useState(false),
    [line, setLine] = useState(null),
    [status, setStatus] = useState("");
  const [lang, setLang] = useState("en-US"),
    [translated, setTranslated] = useState(null);
  const remotePermission = useRef(false);
  const pendingPhrase = useRef(null);
  const nonce = useRef(crypto.randomUUID()),
    remoteNonce = useRef(null),
    permission = useRef(false),
    speech = useRef(null);
  const Recognizer = window.SpeechRecognition || window.webkitSpeechRecognition;
  const localSupport = Recognizer && "processLocally" in Recognizer.prototype;
  useEffect(() => {
    const stop = () => {
      if (pendingPhrase.current) clearTimeout(pendingPhrase.current.timer);
      pendingPhrase.current = null;
      speech.current?.abort();
      speech.current = null;
    };
    const send = (data) =>
      call
        .sendData(topic, data)
        .catch(() => setStatus("Caption signaling unavailable."));
    const unsubscribe = call.on("call.data", (event) => {
      if (
        event.topic !== topic ||
        event.user_session_id !== peer ||
        !event.data
      )
        return;
      const data = event.data;
      if (
        data.type === "phrase-request" &&
        data.nonce === nonce.current &&
        typeof data.id === "string"
      ) {
        void send({
          type: "phrase-permission",
          nonce: remoteNonce.current,
          id: data.id,
          allowed: permission.current && call.state.participants.length === 2,
        });
      }
      if (
        data.type === "phrase-permission" &&
        data.nonce === nonce.current &&
        pendingPhrase.current &&
        pendingPhrase.current.id === data.id
      ) {
        const pending = pendingPhrase.current;
        clearTimeout(pending.timer);
        pendingPhrase.current = null;
        if (
          data.allowed === true &&
          permission.current &&
          remotePermission.current
        )
          pending.begin();
        else setStatus("Caption permission unavailable.");
      }
      if (data.type === "hello" && typeof data.nonce === "string") {
        remoteNonce.current = data.nonce;
        void send({
          type: "consent",
          nonce: data.nonce,
          allowed: permission.current,
        });
      }
      if (data.type === "consent" && data.nonce === nonce.current) {
        remotePermission.current = data.allowed === true;
        setRemote(remotePermission.current);
        if (data.allowed !== true) {
          stop();
          setLine(null);
          setTranslated(null);
        }
      }
      if (
        data.type === "line" &&
        data.nonce === nonce.current &&
        permission.current &&
        remotePermission.current &&
        typeof data.text === "string"
      ) {
        setLine({ text: data.text.slice(0, 2000) });
        setTranslated(null);
      }
    });
    void send({ type: "hello", nonce: nonce.current });
    return () => {
      permission.current = false;
      remotePermission.current = false;
      stop();
      unsubscribe();
      if (remoteNonce.current)
        void call
          .sendData(topic, {
            type: "consent",
            nonce: remoteNonce.current,
            allowed: false,
          })
          .catch(() => {});
    };
  }, [call, peer]);
  useEffect(() => {
    if (!microphone.isEnabled || !agreed || !remote) speech.current?.abort();
  }, [microphone.isEnabled, agreed, remote]);
  function consent(value) {
    permission.current = value;
    setAgreed(value);
    if (!value) {
      if (pendingPhrase.current) clearTimeout(pendingPhrase.current.timer);
      pendingPhrase.current = null;
      speech.current?.abort();
      setLine(null);
      setTranslated(null);
    }
    void call
      .sendData(topic, { type: "hello", nonce: nonce.current })
      .catch(() => setStatus("Partner unavailable."));
    if (remoteNonce.current)
      void call
        .sendData(topic, {
          type: "consent",
          nonce: remoteNonce.current,
          allowed: value,
        })
        .catch(() => setStatus("Partner unavailable."));
  }
  function startRecognition() {
    const track = microphone.mediaStream?.getAudioTracks()[0];
    if (
      !localSupport ||
      !permission.current ||
      !remotePermission.current ||
      !remoteNonce.current ||
      !track?.enabled ||
      track.readyState !== "live" ||
      call.state.participants.length !== 2
    )
      return;
    speech.current?.abort();
    const recognizer = new Recognizer();
    speech.current = recognizer;
    recognizer.processLocally = true;
    recognizer.lang = lang;
    recognizer.continuous = false;
    recognizer.interimResults = false;
    recognizer.onresult = (event) => {
      if (
        !remotePermission.current ||
        !permission.current ||
        speech.current !== recognizer ||
        !track.enabled ||
        call.state.participants.length !== 2
      )
        return;
      const text = event.results[event.resultIndex]?.[0]?.transcript?.slice(
        0,
        2000,
      );
      if (text) {
        setStatus("");
        setLine({ text });
        setTranslated(null);
        void call
          .sendData(topic, { type: "line", nonce: remoteNonce.current, text })
          .catch(() => setStatus("Caption delivery failed."));
      }
    };
    recognizer.onerror = () =>
      setStatus(
        "On-device recognition unavailable. Check the installed language and microphone.",
      );
    recognizer.onend = () => {
      if (speech.current === recognizer) speech.current = null;
    };
    try {
      recognizer.start(track);
      setStatus("Listening for one phrase…");
    } catch {
      setStatus("Could not start recognition.");
    }
  }
  function requestPhrase() {
    if (
      pendingPhrase.current ||
      !permission.current ||
      !remotePermission.current
    )
      return;
    const id = crypto.randomUUID();
    const expire = () => {
      if (pendingPhrase.current?.id !== id) return;
      clearTimeout(pendingPhrase.current.timer);
      pendingPhrase.current = null;
      setStatus("Partner unavailable. Request the phrase again.");
    };
    pendingPhrase.current = {
      id,
      begin: startRecognition,
      timer: setTimeout(expire, 4000),
    };
    setStatus("Checking partner consent…");
    void call
      .sendData(topic, {
        type: "phrase-request",
        nonce: remoteNonce.current,
        id,
      })
      .catch(expire);
  }
  return (
    <details className="panel">
      <summary className="cursor-pointer">Live captions · experimental</summary>
      <div className="mt-3 grid gap-2 text-sm">
        <label>
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => consent(e.target.checked)}
          />{" "}
          I agree to share captions of my speech with this partner and allow
          translation by the configured provider.
        </label>
        <p>
          {remote
            ? "Partner consent received."
            : "Waiting for partner consent."}
        </p>
        {localSupport ? (
          <div className="flex flex-wrap gap-2">
            <select
              className="select select-bordered select-sm"
              aria-label="Spoken language"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
            >
              {languageChoices.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <button
              className="btn btn-sm"
              disabled={!agreed || !remote || !microphone.isEnabled}
              onClick={requestPhrase}
            >
              Caption my next phrase
            </button>
          </div>
        ) : (
          <p>
            This browser can display captions. Speaking requires on-device
            speech recognition.
          </p>
        )}
        {line && agreed && remote && (
          <div aria-live="polite">
            <p>{line.text}</p>
            {translated?.line === line && <p>{translated.text}</p>}
            <button
              className="btn btn-xs"
              onClick={() =>
                translateMessage(line.text, target)
                  .then((data) =>
                    setTranslated({ line, text: data.translatedText }),
                  )
                  .catch(() => setStatus("Caption translation unavailable."))
              }
            >
              Translate to {target}
            </button>
          </div>
        )}
        <p role="status">{status}</p>
      </div>
    </details>
  );
}
export default function CallCaptions({ target }) {
  const call = useCall();
  const {
    useParticipants,
    useLocalParticipant,
    useMicrophoneState,
    useCallCallingState,
  } = useCallStateHooks();
  const participants = useParticipants(),
    local = useLocalParticipant(),
    mic = useMicrophoneState(),
    state = useCallCallingState();
  const other = participants.find((p) => p.sessionId !== local?.sessionId);
  if (participants.length !== 2 || !local || !other || state !== "joined")
    return null;
  return (
    <CaptionSession
      key={local.sessionId + ":" + other.sessionId}
      call={call}
      peer={other.sessionId}
      microphone={mic}
      target={target}
    />
  );
}
