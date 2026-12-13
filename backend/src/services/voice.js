const maxBytes = 8 * 1024 * 1024;
export function audioFormat(bytes) {
  if (bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])))
    return ["audio/webm", "webm"];
  if (bytes.toString("ascii", 0, 4) === "OggS") return ["audio/ogg", "ogg"];
  if (bytes.toString("ascii", 4, 8) === "ftyp") return ["audio/mp4", "m4a"];
  if (
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WAVE"
  )
    return ["audio/wav", "wav"];
  if (
    bytes.toString("ascii", 0, 3) === "ID3" ||
    (bytes[0] === 255 && (bytes[1] & 224) === 224)
  )
    return ["audio/mpeg", "mp3"];
  return null;
}
export async function transcribeVoice(attachment) {
  const source = new URL(attachment.asset_url);
  const hosts = (process.env.VOICE_MEDIA_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (
    source.protocol !== "https:" ||
    source.username ||
    source.password ||
    !hosts.includes(source.origin)
  )
    throw Object.assign(new Error("Unapproved media origin."), { status: 422 });
  const response = await fetch(source, {
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok || !response.body) throw new Error("Voice file unavailable");
  const parts = [];
  let size = 0;
  for await (const part of response.body) {
    size += part.length;
    if (size > maxBytes)
      throw Object.assign(new Error("Voice file too large."), { status: 413 });
    parts.push(part);
  }
  const bytes = Buffer.concat(parts, size),
    format = audioFormat(bytes);
  if (!format)
    throw Object.assign(new Error("Unsupported voice file."), { status: 422 });
  const form = new FormData();
  form.set("model", process.env.AI_TRANSCRIPTION_MODEL);
  form.set(
    "file",
    new Blob([bytes], { type: format[0] }),
    "voice." + format[1],
  );
  const upstream = await fetch(
    process.env.AI_BASE_URL.replace(/\/+$/, "") + "/audio/transcriptions",
    {
      method: "POST",
      redirect: "error",
      headers: process.env.AI_API_KEY
        ? { authorization: "Bearer " + process.env.AI_API_KEY }
        : {},
      body: form,
      signal: AbortSignal.timeout(30000),
    },
  );
  if (!upstream.ok) throw new Error("Transcription unavailable");
  const data = await upstream.json();
  if (typeof data.text !== "string" || !data.text.trim())
    throw new Error("Empty transcript");
  return data.text;
}
