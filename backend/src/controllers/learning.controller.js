import Entry from "../models/Entry.js";

export async function learningProgress(req, res) {
  const owner = req.user._id,
    since = new Date(Date.now() - 7 * 86400000);
  const [rows, mistakes] = await Promise.all([
    Entry.aggregate([
      {
        $match: { owner, kind: { $in: ["vocabulary", "grammar", "exercise"] } },
      },
      {
        $group: {
          _id: "$kind",
          total: { $sum: 1 },
          week: { $sum: { $cond: [{ $gte: ["$createdAt", since] }, 1, 0] } },
        },
      },
    ]),
    Entry.aggregate([
      { $match: { owner, kind: "grammar", createdAt: { $gte: since } } },
      { $unwind: "$categories" },
      { $group: { _id: "$categories", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
    ]),
  ]);
  res.json({
    since,
    counts: Object.fromEntries(
      rows.map((r) => [r._id, { total: r.total, week: r.week }]),
    ),
    mistakes,
  });
}
