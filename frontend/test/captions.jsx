import { createRoot } from "react-dom/client";
import { CaptionSession } from "../src/components/CallCaptions.jsx";

const participants = ["speaker", "listener"];
const receivers = new Map();
const records = { starts: 0, aborts: 0, lines: [], drop: [], finish: null };
window.captionFixture = records;
function endpoint(id) {
  return {
    state: { participants },
    on(_type, fn) {
      receivers.set(id, fn);
      return () => receivers.delete(id);
    },
    async sendData(topic, data) {
      if (records.drop.includes(data.type)) return;
      if (data.type === "line") records.lines.push(data.text);
      const peer = participants.find((value) => value !== id);
      queueMicrotask(() =>
        receivers.get(peer)?.({ topic, user_session_id: id, data }),
      );
    },
  };
}
class LocalRecognizer {
  get processLocally() {
    return this.local;
  }
  set processLocally(value) {
    this.local = value;
  }
  start(track) {
    if (!this.local || track.kind !== "audio")
      throw new Error("Expected local recognition on a microphone track.");
    records.starts++;
    records.finish = (text) =>
      this.onresult({ resultIndex: 0, results: [[{ transcript: text }]] });
  }
  abort() {
    records.aborts++;
    this.onend?.();
  }
}
Object.defineProperty(window, "SpeechRecognition", {
  configurable: true,
  value: LocalRecognizer,
});
const microphone = {
  isEnabled: true,
  mediaStream: {
    getAudioTracks: () => [
      { kind: "audio", enabled: true, readyState: "live" },
    ],
  },
};

createRoot(document.getElementById("test")).render(
  participants.map((id, index) => (
    <section key={id} aria-label={id}>
      <CaptionSession
        call={endpoint(id)}
        peer={participants[1 - index]}
        microphone={microphone}
        target="hi"
      />
    </section>
  )),
);
