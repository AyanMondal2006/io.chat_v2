import mongoose from "mongoose";

export const kinds = [
  "note",
  "task",
  "link",
  "message",
  "article",
  "vocabulary",
  "grammar",
  "exercise",
  "call",
];
const schema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    kind: { type: String, enum: kinds, required: true },
    text: { type: String, required: true, maxlength: 6000 },
    url: { type: String, maxlength: 2048 },
    done: { type: Boolean, default: false },
    dueAt: Date,
    categories: [String],
    reference: { type: String, maxlength: 180 },
  },
  { timestamps: true },
);
schema.index({ owner: 1, _id: -1 });
schema.index({ owner: 1, kind: 1, _id: -1 });
schema.index(
  { owner: 1, kind: 1, reference: 1 },
  { unique: true, partialFilterExpression: { reference: { $type: "string" } } },
);
export default mongoose.model("Entry", schema);
