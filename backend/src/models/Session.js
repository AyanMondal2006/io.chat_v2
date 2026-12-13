import mongoose from "mongoose";
const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  refreshHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true, expires: 0 },
});
export const Session = mongoose.model("Session", schema);
const revoked = new mongoose.Schema({
  _id: String,
  expiresAt: { type: Date, required: true, expires: 0 },
});
export const RevokedToken = mongoose.model("RevokedToken", revoked);
