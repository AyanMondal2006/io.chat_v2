import { Router } from "express";
import mongoose from "mongoose";
import { Community, CommunityPost } from "../models/Community.js";
import { protectRoute } from "../middleware/auth.middleware.js";
import { limitRequests } from "../middleware/limits.js";
const router = Router();
router.use(protectRoute, limitRequests(100));
const bad = (res) =>
  res.status(400).json({ message: "Invalid community request." });
const missing = (res) =>
  res.status(404).json({ message: "Community or post unavailable." });
const valid = (s, max) =>
  typeof s === "string" && !!s.trim() && s.length <= max;
const has = (ids, id) => ids.some((v) => String(v) === String(id));
function summary(group, id) {
  const owner = String(group.owner) === id;
  return {
    _id: group._id,
    name: group.name,
    description: group.description,
    visibility: group.visibility,
    joined: has(group.members, id),
    owner,
    channels: group.channels,
    memberCount: group.members.length,
    ...(owner && { requests: group.requests }),
  };
}
router.get("/", async (req, res) => {
  const { q = "", before } = req.query;
  if (
    typeof q !== "string" ||
    q.length > 80 ||
    (before && !mongoose.isObjectIdOrHexString(before))
  )
    return bad(res);
  const where = { $or: [{ visibility: "public" }, { members: req.user.id }] };
  if (q) where.name = { $regex: RegExp.escape(q), $options: "i" };
  if (before) where._id = { $lt: before };
  const rows = await Community.find(where).sort({ _id: -1 }).limit(31);
  res.json({
    items: rows.slice(0, 30).map((g) => summary(g, req.user.id)),
    next: rows.length > 30 ? rows[29]._id : null,
  });
});
router.post("/", limitRequests(5), async (req, res) => {
  const { name, description = "", visibility = "public" } = req.body ?? {};
  if (
    !valid(name, 80) ||
    typeof description !== "string" ||
    description.length > 500 ||
    !["public", "private"].includes(visibility)
  )
    return bad(res);
  res
    .status(201)
    .json(
      summary(
        await Community.create({
          name: name.trim(),
          description,
          visibility,
          owner: req.user.id,
          members: [req.user.id],
        }),
        req.user.id,
      ),
    );
});
router.post("/:id/join", async (req, res) => {
  const group = await Community.findById(req.params.id);
  if (!group) return missing(res);
  const joined =
    has(group.members, req.user.id) || group.visibility === "public";
  await Community.updateOne(
    { _id: group._id },
    { $addToSet: { [joined ? "members" : "requests"]: req.user.id } },
  );
  res.json({ joined });
});
router.use("/:id", async (req, res, next) => {
  const group = await Community.findOne({
    _id: req.params.id,
    members: req.user.id,
  });
  if (!group) return missing(res);
  req.group = group;
  req.moderator = String(group.owner) === req.user.id;
  next();
});
router.get("/:id", (req, res) => res.json(summary(req.group, req.user.id)));
router.post("/:id/approve", async (req, res) => {
  if (!req.moderator)
    return res.status(403).json({ message: "Owner access required." });
  const { userId } = req.body ?? {};
  if (!mongoose.isObjectIdOrHexString(userId)) return bad(res);
  const result = await Community.updateOne(
    { _id: req.group._id, requests: userId },
    { $addToSet: { members: userId }, $pull: { requests: userId } },
  );
  if (!result.matchedCount) return missing(res);
  res.json({ approved: true });
});
router.post("/:id/channels", async (req, res) => {
  if (!req.moderator)
    return res.status(403).json({ message: "Owner access required." });
  const { name } = req.body ?? {};
  if (!valid(name, 40)) return bad(res);
  const updated = await Community.findOneAndUpdate(
    { _id: req.group._id, "channels.19": { $exists: false } },
    { $addToSet: { channels: name.trim() } },
    { returnDocument: "after" },
  );
  if (!updated) return bad(res);
  res.json(summary(updated, req.user.id));
});
router.get("/:id/posts", async (req, res) => {
  const { channel = "general", parent = null, before } = req.query;
  if (
    !req.group.channels.includes(channel) ||
    (parent && !mongoose.isObjectIdOrHexString(parent)) ||
    (before && !mongoose.isObjectIdOrHexString(before))
  )
    return bad(res);
  const where = { community: req.group._id, channel, parent, hidden: false };
  if (
    parent &&
    !(await CommunityPost.exists({
      _id: parent,
      community: req.group._id,
      hidden: false,
    }))
  )
    return missing(res);
  if (before) where._id = { $lt: before };
  const rows = await CommunityPost.find(where)
    .sort({ _id: -1 })
    .limit(31)
    .populate("author", "fullName")
    .lean();
  res.json({
    items: rows
      .slice(0, 30)
      .map((p) => ({
        _id: p._id,
        text: p.text,
        author: p.author?.fullName,
        createdAt: p.createdAt,
        announcement: p.announcement,
        liked: has(p.likes, req.user.id),
        reactions: p.likes.length,
        ...(req.moderator && { reports: p.reports.map((r) => r.reason) }),
      })),
    next: rows.length > 30 ? rows[29]._id : null,
  });
});
router.post("/:id/posts", limitRequests(20), async (req, res) => {
  const {
    text,
    channel = "general",
    parent = null,
    announcement = false,
  } = req.body ?? {};
  if (
    !valid(text, 3000) ||
    !req.group.channels.includes(channel) ||
    (announcement && !req.moderator)
  )
    return bad(res);
  if (
    parent &&
    !(await CommunityPost.exists({
      _id: parent,
      community: req.group._id,
      channel,
      parent: null,
      hidden: false,
    }))
  )
    return missing(res);
  const row = await CommunityPost.create({
    community: req.group._id,
    author: req.user.id,
    text: text.trim(),
    parent,
    channel,
    announcement: !!announcement,
  });
  res.status(201).json({ _id: row._id });
});
router.patch("/:id/posts/:post", async (req, res) => {
  const { action, reason } = req.body ?? {};
  const where = {
    _id: req.params.post,
    community: req.group._id,
    hidden: false,
  };
  let change;
  if (action === "like") change = { $addToSet: { likes: req.user.id } };
  else if (action === "unlike") change = { $pull: { likes: req.user.id } };
  else if (action === "report" && valid(reason, 300)) {
    where["reports.user"] = { $ne: req.user._id };
    change = { $push: { reports: { user: req.user.id, reason } } };
  } else if (action === "hide" && req.moderator)
    change = { $set: { hidden: true } };
  else return bad(res);
  const result = await CommunityPost.updateOne(where, change);
  if (!result.matchedCount) return missing(res);
  res.json({ updated: true });
});
export default router;
