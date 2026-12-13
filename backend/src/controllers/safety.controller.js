import mongoose from "mongoose";
import User from "../models/User.js";
import UserReport from "../models/UserReport.js";
import { streamClient } from "../lib/stream.js";

export async function block(req, res) {
  const peer = req.params.id;
  if (
    !mongoose.isObjectIdOrHexString(peer) ||
    peer === req.user.id ||
    !(await User.exists({ _id: peer }))
  )
    return res.status(400).json({ message: "Invalid profile." });
  if (typeof req.body?.blocked !== "boolean")
    return res.status(400).json({ message: "Choose a block setting." });
  const blocked = req.body.blocked;
  // Keep local access closed until the hosted operation succeeds on unblock.
  if (blocked)
    await User.updateOne(
      { _id: req.user.id },
      { $addToSet: { blocked: peer } },
    );
  if (process.env.STREAM_API_KEY && process.env.STREAM_API_SECRET) {
    try {
      const client = streamClient();
      if (blocked) await client.blockUser(peer, req.user.id);
      else await client.unBlockUser(peer, req.user.id);
    } catch {
      return res
        .status(503)
        .json({
          message:
            "Local access is restricted. Retry to synchronize with chat.",
        });
    }
  }
  if (!blocked)
    await User.updateOne({ _id: req.user.id }, { $pull: { blocked: peer } });
  res.json({ blocked });
}
export async function report(req, res) {
  const { reason } = req.body ?? {};
  if (
    !mongoose.isObjectIdOrHexString(req.params.id) ||
    req.params.id === req.user.id ||
    typeof reason !== "string" ||
    !reason.trim() ||
    reason.length > 500
  )
    return res
      .status(400)
      .json({ message: "Enter a valid profile and reason." });
  if (!(await User.exists({ _id: req.params.id })))
    return res.status(404).json({ message: "Profile unavailable." });
  await UserReport.create({
    subject: req.params.id,
    reporter: req.user.id,
    reason: reason.trim(),
  });
  res.status(201).json({ message: "Report received." });
}
