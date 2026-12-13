import mongoose from "mongoose";
import User from "../models/User.js";

export async function discover(req, res) {
  const { q = "", native = "all", learning = "all", before = "" } = req.query;
  if (
    ![q, native, learning, before].every(
      (x) => typeof x === "string" && x.length <= 100,
    )
  )
    return res.status(400).json({ message: "Invalid discovery filter." });
  const where = {
    _id: { $nin: [req.user._id, ...req.user.friends, ...req.user.blocked] },
    isOnboarded: true,
    "preferences.discoverable": { $ne: false },
    blocked: { $ne: req.user._id },
  };
  if (q.trim().startsWith("@"))
    where.username = q.trim().slice(1).toLowerCase();
  else if (q.trim())
    where.$or = ["fullName", "username", "location", "bio"].map((k) => ({
      [k]: { $regex: RegExp.escape(q.trim()), $options: "i" },
    }));
  if (native !== "all") where.nativeLanguage = native;
  if (learning !== "all") where.learningLanguage = learning;
  let cursor;
  if (before) {
    const [score, id] = before.split(".");
    if (!/^\d{1,3}$/.test(score) || !mongoose.isObjectIdOrHexString(id))
      return res.status(400).json({ message: "Invalid cursor." });
    cursor = { score: Number(score), id: new mongoose.Types.ObjectId(id) };
  }
  const prefs = req.user.preferences || {};
  const points = (match, n) => ({ $cond: [match, n, 0] });
  const languagePoints = (field, language) =>
    language ? points({ $eq: [field, { $literal: language }] }, 4) : 0;
  const score = {
    $add: [
      languagePoints("$nativeLanguage", req.user.learningLanguage),
      languagePoints("$learningLanguage", req.user.nativeLanguage),
      {
        $size: {
          $setIntersection: [
            { $ifNull: ["$preferences.interests", []] },
            { $literal: prefs.interests || [] },
          ],
        },
      },
      prefs.learningGoal
        ? points(
            {
              $eq: [
                "$preferences.learningGoal",
                { $literal: prefs.learningGoal },
              ],
            },
            2,
          )
        : 0,
      prefs.contactMode
        ? points(
            {
              $eq: [
                "$preferences.contactMode",
                { $literal: prefs.contactMode },
              ],
            },
            1,
          )
        : 0,
    ],
  };
  const rows = await User.aggregate([
    { $match: where },
    { $set: { score } },
    ...(cursor
      ? [
          {
            $match: {
              $or: [
                { score: { $lt: cursor.score } },
                { score: cursor.score, _id: { $gt: cursor.id } },
              ],
            },
          },
        ]
      : []),
    { $sort: { score: -1, _id: 1 } },
    { $limit: 25 },
    {
      $project: {
        score: 1,
        fullName: 1,
        username: 1,
        profilePic: 1,
        bio: 1,
        nativeLanguage: 1,
        learningLanguage: 1,
        location: 1,
      },
    },
  ]);
  const items = rows.slice(0, 24);
  res.json({
    items,
    next: rows.length > 24 ? items.at(-1).score + "." + items.at(-1)._id : null,
  });
}
