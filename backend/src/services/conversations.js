import mongoose from "mongoose";
import User from "../models/User.js";
import { generateVideoServerToken, streamClient } from "../lib/stream.js";

export async function friendship(user, peerId) {
  if (
    !mongoose.isObjectIdOrHexString(peerId) ||
    !user.friends.some((id) => String(id) === peerId) ||
    user.blocked?.some((id) => String(id) === peerId)
  )
    return null;
  return User.findOne({
    _id: peerId,
    friends: user._id,
    blocked: { $ne: user._id },
    deletionRequested: { $ne: true },
  }).select("fullName profilePic");
}

// Only reuse provider setup. The route checks both users' access on every open.
const prepared = new Map();
async function prepareChat(client, id, profiles, creator) {
  const version = JSON.stringify(profiles);
  const cached = prepared.get(id);
  if (cached?.version === version && cached.expires > Date.now())
    return cached.ready;

  const ready = client.upsertUsers(profiles).then(async () => {
    await client
      .channel("messaging", id, {
        created_by_id: creator,
        members: profiles.map((p) => p.id),
      })
      .create();
  });
  prepared.delete(id);
  if (prepared.size >= 1000) prepared.delete(prepared.keys().next().value);
  prepared.set(id, { version, ready, expires: Date.now() + 300_000 });
  try {
    await ready;
  } catch (error) {
    if (prepared.get(id)?.ready === ready) prepared.delete(id);
    throw error;
  }
}

export async function provision(user, peer, kind) {
  const profiles = [user, peer]
    .map((p) => ({ id: p.id, name: p.fullName, image: p.profilePic || "" }))
    .sort((a, b) => a.id.localeCompare(b.id));
  const ids = profiles.map((p) => p.id);
  const id = ids.join("-");
  const client = streamClient();
  if (kind === "chat") {
    await prepareChat(client, id, profiles, user.id);
  } else {
    await client.upsertUsers(profiles);
    const base =
      process.env.STREAM_VIDEO_BASE_URL ||
      "https://video.stream-io-api.com/api/v2";
    const url = new URL(base.replace(/\/+$/, "") + "/video/call/default/" + id);
    url.searchParams.set("api_key", process.env.STREAM_API_KEY);
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "stream-auth-type": "jwt",
        Authorization: generateVideoServerToken(),
      },
      body: JSON.stringify({
        data: {
          created_by_id: user.id,
          members: ids.map((user_id) => ({ user_id })),
        },
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      const failure = await res.json().catch(() => null);
      // Keep provider diagnostics server-side without logging the token or URL.
      console.error("Stream Video room setup failed", {
        status: res.status,
        code: Number.isInteger(failure?.code) ? failure.code : undefined,
      });
      throw new Error("Call service unavailable");
    }
  }
  return id;
}
