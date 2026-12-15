import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Entry from "../models/Entry.js";
import AssistantChat from "../models/AssistantChat.js";
import FriendRequest from "../models/FriendRequest.js";
import { Session } from "../models/Session.js";
import { Community, CommunityPost } from "../models/Community.js";
import UserReport from "../models/UserReport.js";

async function processAccount(user) {
  const id = user._id;
  // Explicit local-only installations can finish without a hosted account.
  if (
    process.env.LOCAL_ONLY_ACCOUNTS !== "true" ||
    process.env.STREAM_API_KEY
  ) {
    if (!process.env.STREAM_API_KEY || !process.env.STREAM_API_SECRET)
      throw new Error("Missing Stream credentials");
    const base =
      process.env.STREAM_PLATFORM_URL ||
      "https://chat.stream-io-api.com/api/v2";
    const path = user.deletionTask
      ? "/tasks/" + encodeURIComponent(user.deletionTask)
      : "/users/delete";
    const url = new URL(base.replace(/\/+$/, "") + path);
    url.searchParams.set("api_key", process.env.STREAM_API_KEY);
    const payload = {
      user_ids: [user.id],
      user: "pruning",
      messages: "pruning",
      conversations: "keep",
      calls: "hard",
      files: true,
    };
    const res = await fetch(url, {
      method: user.deletionTask ? "GET" : "POST",
      signal: AbortSignal.timeout(8000),
      headers: {
        "Content-Type": "application/json",
        "stream-auth-type": "jwt",
        authorization: jwt.sign(
          { server: true },
          process.env.STREAM_API_SECRET,
          { expiresIn: "2m" },
        ),
      },
      body: user.deletionTask ? undefined : JSON.stringify(payload),
    });
    if (!res.ok) throw new Error("Stream deletion unavailable");
    const data = await res.json();
    if (!user.deletionTask) {
      if (!data.task_id) throw new Error("Missing deletion receipt");
      await User.updateOne(
        { _id: id },
        { $set: { deletionTask: data.task_id } },
      );
      return;
    }
    if (data.status === "failed") {
      await User.updateOne({ _id: id }, { $unset: { deletionTask: 1 } });
      throw new Error("Stream deletion failed");
    }
    if (data.status !== "completed") return;
  }
  await Promise.all([
    Session.deleteMany({ user: id }),
    Entry.deleteMany({ owner: id }),
    AssistantChat.deleteMany({ owner: id }),
    FriendRequest.deleteMany({ $or: [{ sender: id }, { recipient: id }] }),
    User.updateMany(
      { $or: [{ friends: id }, { blocked: id }] },
      { $pull: { friends: id, blocked: id } },
    ),
    Community.updateMany(
      { $or: [{ members: id }, { requests: id }] },
      { $pull: { members: id, requests: id } },
    ),
    CommunityPost.updateMany(
      { $or: [{ likes: id }, { "reports.user": id }] },
      { $pull: { likes: id, reports: { user: id } } },
    ),
    UserReport.deleteMany({ $or: [{ reporter: id }, { subject: id }] }),
  ]);
  await CommunityPost.updateMany(
    { author: id },
    { $set: { text: "[deleted]", author: null } },
  );
  for await (const group of Community.find({ owner: id }).cursor()) {
    const successor = group.members[0];
    if (successor)
      await Community.updateOne(
        { _id: group._id, owner: id },
        { $set: { owner: successor } },
      );
    else {
      await CommunityPost.deleteMany({ community: group._id });
      await Community.deleteOne({
        _id: group._id,
        owner: id,
        members: { $size: 0 },
      });
    }
  }
  await User.deleteOne({ _id: id, deletionRequested: true });
}
export async function runDeletionBatch() {
  const now = new Date();
  const user = await User.findOneAndUpdate(
    {
      deletionRequested: true,
      $or: [{ deletionLease: null }, { deletionLease: { $lt: now } }],
    },
    { $set: { deletionLease: new Date(+now + 300000) } },
    { returnDocument: "after", sort: { deletionLease: 1 } },
  ).select("+deletionTask");
  if (user) await processAccount(user);
}
export function startDeletionWorker() {
  const timer = setInterval(() => {
    runDeletionBatch().catch(() =>
      console.error(
        "Account deletion pending. Review provider configuration and retry status.",
      ),
    );
  }, 30000);
  timer.unref();
}
