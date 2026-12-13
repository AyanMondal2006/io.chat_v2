import mongoose from "mongoose";

const friendrequestsSchema = new mongoose.Schema(
  {
    pairKey: String,
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "accepted"],
      default: "pending",
    },
  },
  {
    timestamps: true,
  },
);

friendrequestsSchema.index(
  { pairKey: 1 },
  { unique: true, partialFilterExpression: { pairKey: { $type: "string" } } },
);
friendrequestsSchema.index({ recipient: 1, status: 1, _id: -1 });
friendrequestsSchema.index({ sender: 1, status: 1, _id: -1 });
const FriendRequest = mongoose.model("FriendRequest", friendrequestsSchema);

export default FriendRequest;
