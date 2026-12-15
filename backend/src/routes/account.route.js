import { Router } from "express";
import { once } from "node:events";
import User from "../models/User.js";
import FriendRequest from "../models/FriendRequest.js";
import Entry from "../models/Entry.js";
import AssistantChat from "../models/AssistantChat.js";
import { Community, CommunityPost } from "../models/Community.js";
import UserReport from "../models/UserReport.js";
import { streamClient } from "../lib/stream.js";
import { protectRoute } from "../middleware/auth.middleware.js";
import { limitRequests } from "../middleware/limits.js";

const router = Router();
router.use(protectRoute, limitRequests(10));
router.get("/export", async (req, res) => {
  const id = req.user._id;
  res.attachment("io-chat-data.jsonl").type("application/x-ndjson");
  const send = async (type, value) => {
    if (res.destroyed) return;
    if (!res.write(JSON.stringify({ type, value }) + "\n")) {
      const controller = new AbortController();
      const closed = () => controller.abort();
      res.once("close", closed);
      try {
        await once(res, "drain", { signal: controller.signal });
      } finally {
        res.off("close", closed);
      }
    }
  };
  await send("profile", req.user);
  const sets = [
    ["workspace", Entry.find({ owner: id })],
    ["assistant-chat", AssistantChat.find({ owner: id })],
    [
      "friend-request",
      FriendRequest.find({ $or: [{ sender: id }, { recipient: id }] }),
    ],
    [
      "membership",
      Community.find({ members: id }).select(
        "name description visibility createdAt",
      ),
    ],
    [
      "post",
      CommunityPost.find({ author: id }).select(
        "community channel parent text createdAt hidden",
      ),
    ],
    ["reaction", CommunityPost.find({ likes: id }).select("_id community")],
    [
      "submitted-report",
      UserReport.find({ reporter: id }).select(
        "subject reason status createdAt",
      ),
    ],
  ];
  for (const [type, query] of sets) {
    if (res.destroyed) break;
    for await (const row of query.lean().cursor()) {
      if (res.destroyed) break;
      await send(type, row);
    }
  }
  res.end();
});
router.post("/stream-export", limitRequests(2, 3600000), async (req, res) => {
  try {
    const task = await streamClient().exportUsers({ user_ids: [req.user.id] });
    if (!task.task_id) throw new Error();
    await User.updateOne(
      { _id: req.user.id },
      { $set: { streamExport: task.task_id } },
    );
    res.status(202).json({ status: "pending" });
  } catch {
    res.status(503).json({ message: "Communication export unavailable." });
  }
});
router.get("/stream-export", async (req, res) => {
  const owner = await User.findById(req.user.id).select("+streamExport");
  if (!owner?.streamExport) return res.json({ status: "none" });
  try {
    const result = await streamClient().getTask(owner.streamExport);
    const url = result.result?.url;
    res.json({
      status: result.status,
      url:
        result.status === "completed" &&
        typeof url === "string" &&
        url.startsWith("https://")
          ? url
          : undefined,
    });
  } catch {
    res.status(503).json({ message: "Export status unavailable." });
  }
});
router.delete("/", limitRequests(3), async (req, res) => {
  const user = await User.findById(req.user.id).select("+password");
  if (
    req.body?.confirm !== "DELETE" ||
    typeof req.body?.password !== "string" ||
    !(await user.matchPassword(req.body.password))
  )
    return res
      .status(400)
      .json({ message: "Enter your password and type DELETE to confirm." });
  await User.updateOne(
    { _id: user._id },
    { $set: { deletionRequested: true, isOnboarded: false } },
  );
  res.status(202).json({ message: "Account closed. Data removal is queued." });
});
export default router;
