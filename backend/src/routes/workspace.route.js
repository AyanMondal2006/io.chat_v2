import { Router } from "express";
import mongoose from "mongoose";
import User from "../models/User.js";
import { learningProgress } from "../controllers/learning.controller.js";
import Entry, { kinds } from "../models/Entry.js";
import { protectRoute } from "../middleware/auth.middleware.js";
import { limitRequests } from "../middleware/limits.js";
import { topics } from "../services/news.js";
import { isLanguageCode } from "../services/translation.js";
const router = Router();
router.use(protectRoute);
const bad = (res) =>
  res.status(400).json({ message: "Check the supplied fields." });
router.patch("/preferences", async (req, res) => {
  const fields = req.body || {};
  const allowed = {
    discoverable: (v) => typeof v === "boolean",
    learningGoal: (v) => ["", "fluency", "work", "study", "travel"].includes(v),
    contactMode: (v) => ["", "chat", "call", "both"].includes(v),
    allowFocusFrom: (v) =>
      Array.isArray(v) &&
      v.length <= 50 &&
      v.every(
        (id) =>
          typeof id === "string" &&
          req.user.friends.some((f) => String(f) === id),
      ),
    language: isLanguageCode,
    autoTranslate: (v) => typeof v === "boolean",
    lowBandwidth: (v) => typeof v === "boolean",
    learnHistory: (v) => typeof v === "boolean",
    privacyHints: (v) => typeof v === "boolean",
    focusUntil: (v) =>
      v === null || (typeof v === "string" && Number.isFinite(Date.parse(v))),
    interests: (v) =>
      Array.isArray(v) &&
      v.length <= topics.length &&
      v.every((t) => topics.includes(t)),
  };
  if (
    !Object.keys(fields).length ||
    !Object.entries(fields).every(
      ([k, v]) => Object.hasOwn(allowed, k) && allowed[k](v),
    )
  )
    return bad(res);
  const updates = Object.fromEntries(
    Object.entries(fields).map(([k, v]) => ["preferences." + k, v]),
  );
  const user = await User.findByIdAndUpdate(
    req.user.id,
    { $set: updates },
    { returnDocument: "after", runValidators: true },
  );
  res.json({ user });
});
router.get("/due", async (req, res) =>
  res.json({
    items: await Entry.find({
      owner: req.user.id,
      kind: "task",
      done: false,
      dueAt: { $lte: new Date(), $ne: null },
    })
      .sort({ dueAt: 1 })
      .limit(5)
      .select("text dueAt"),
  }),
);
router.get("/learning-progress", learningProgress);
router.get("/entries", async (req, res) => {
  const { before, kind, q } = req.query;
  if (
    (before && !mongoose.isObjectIdOrHexString(before)) ||
    (kind && !kinds.includes(kind)) ||
    (q && (typeof q !== "string" || q.length > 100))
  )
    return bad(res);
  const filter = { owner: req.user.id };
  if (before) filter._id = { $lt: before };
  if (kind) filter.kind = kind;
  if (q) filter.text = { $regex: RegExp.escape(q), $options: "i" };
  const rows = await Entry.find(filter).sort({ _id: -1 }).limit(31).lean();
  res.json({
    items: rows.slice(0, 30),
    next: rows.length > 30 ? rows[29]._id : null,
  });
});
router.post("/entries", limitRequests(60), async (req, res) => {
  const { kind, text, url, dueAt, reference, categories = [] } = req.body ?? {};
  if (
    !kinds.includes(kind) ||
    typeof text !== "string" ||
    !text.trim() ||
    text.length > 6000 ||
    (url !== undefined &&
      (typeof url !== "string" ||
        !/^https?:\/\//i.test(url) ||
        url.length > 2048)) ||
    (dueAt &&
      (typeof dueAt !== "string" || !Number.isFinite(Date.parse(dueAt)))) ||
    (reference !== undefined &&
      (typeof reference !== "string" ||
        !reference.length ||
        reference.length > 180))
  )
    return bad(res);
  if (
    !Array.isArray(categories) ||
    categories.length > 20 ||
    !categories.every((c) => typeof c === "string" && c.length <= 100)
  )
    return bad(res);
  const values = {
    categories: kind === "grammar" ? [...new Set(categories)] : [],
    owner: req.user.id,
    kind,
    text: text.trim(),
    url,
    dueAt: dueAt || undefined,
    reference,
  };
  if (reference) {
    const filter = { owner: req.user.id, kind, reference };
    try {
      return res.json(
        await Entry.findOneAndUpdate(
          filter,
          { $setOnInsert: values },
          { upsert: true, returnDocument: "after", runValidators: true },
        ),
      );
    } catch (error) {
      if (error.code !== 11000) throw error;
      return res.json(await Entry.findOne(filter));
    }
  }
  res.status(201).json(await Entry.create(values));
});
router.patch("/entries/:id", async (req, res) => {
  if (typeof req.body?.done !== "boolean") return bad(res);
  const row = await Entry.findOneAndUpdate(
    { _id: req.params.id, owner: req.user.id, kind: "task" },
    { $set: { done: req.body.done } },
    { returnDocument: "after" },
  );
  if (!row) return res.status(404).json({ message: "Task not found." });
  res.json(row);
});
router.delete("/entries/:id", async (req, res) => {
  const row = await Entry.deleteOne({ _id: req.params.id, owner: req.user.id });
  if (!row.deletedCount)
    return res.status(404).json({ message: "Entry not found." });
  res.sendStatus(204);
});
export default router;
