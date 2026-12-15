import mongoose from "mongoose";

export const assistantActions = ["assistant", "summary", "practice", "clarity"];

const turn = new mongoose.Schema({
  action: { type: String, enum: assistantActions, required: true },
  question: { type: String, required: true, maxlength: 12000 },
  answer: { type: String, required: true, maxlength: 12000 },
  createdAt: { type: Date, default: Date.now },
});

const schema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: { type: String, required: true, maxlength: 100 },
    turns: [turn],
  },
  { timestamps: true, optimisticConcurrency: true },
);
schema.index({ owner: 1, updatedAt: -1, _id: -1 });

export default mongoose.model("AssistantChat", schema);
