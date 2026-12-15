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
  }).select("fullName profilePic");
}
export async function provision(user, peer, kind) {
  const ids = [user.id, peer.id].sort();
  const id = ids.join("-");
  const client = streamClient();
  await client.upsertUsers(
    [user, peer].map((p) => ({
      id: p.id,
      name: p.fullName,
      image: p.profilePic || "",
    })),
  );
  if (kind === "chat") {
    await client
      .channel("messaging", id, { created_by_id: user.id, members: ids })
      .create();
  } else {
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
