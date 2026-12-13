import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    reporter: { type: mongoose.Schema.Types.ObjectId, required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, required: true },
    reason: { type: String, required: true, maxlength: 500 },
    status: { type: String, default: "open" },
  },
  { timestamps: true },
);
schema.index({ status: 1, createdAt: 1 });
export default mongoose.model("UserReport", schema);
