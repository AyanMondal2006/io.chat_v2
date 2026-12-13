import test from "node:test";
import assert from "node:assert/strict";
import { audioFormat, transcribeVoice } from "../src/services/voice.js";

test("voice transcription accepts known containers and rejects arbitrary media origins", async () => {
  assert.equal(audioFormat(Buffer.from("OggSsample"))[1], "ogg");
  assert.equal(audioFormat(Buffer.from("not audio")), null);
  process.env.VOICE_MEDIA_ORIGINS = "https://media.example.test";
  await assert.rejects(
    transcribeVoice({ asset_url: "https://other.example.test/audio" }),
    (err) => err.status === 422,
  );
});
test("transcription sends bounded audio to the configured provider and returns text only", async (t) => {
  const calls = [];
  process.env.VOICE_MEDIA_ORIGINS = "https://media.example.test";
  process.env.AI_BASE_URL = "http://local.invalid/v1";
  process.env.AI_TRANSCRIPTION_MODEL = "test";
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push(String(url));
    if (calls.length === 1) return new Response(Buffer.from("OggSsynthetic"));
    assert.equal(options.body.get("model"), "test");
    return Response.json({ text: "Local test transcript" });
  });
  assert.equal(
    await transcribeVoice({ asset_url: "https://media.example.test/a" }),
    "Local test transcript",
  );
  assert.equal(calls.length, 2);
});
