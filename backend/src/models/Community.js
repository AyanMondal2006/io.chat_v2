import mongoose from "mongoose";
const objectId = mongoose.Schema.Types.ObjectId;
const community = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 80 },
    description: { type: String, maxlength: 500 },
    visibility: {
      type: String,
      enum: ["public", "private"],
      default: "public",
    },
    owner: { type: objectId, ref: "User", required: true },
    members: [{ type: objectId, ref: "User" }],
    requests: [{ type: objectId, ref: "User" }],
    channels: { type: [String], default: ["general"] },
  },
  { timestamps: true },
);
community.index({ visibility: 1, _id: -1 });
community.index({ members: 1, _id: -1 });
export const Community = mongoose.model("Community", community);
const post = new mongoose.Schema(
  {
    community: { type: objectId, required: true },
    author: { type: objectId, ref: "User", required: true },
    channel: { type: String, default: "general" },
    parent: { type: objectId, default: null },
    text: { type: String, required: true, maxlength: 3000 },
    announcement: Boolean,
    likes: [objectId],
    reports: [{ user: objectId, reason: String }],
    hidden: { type: Boolean, default: false },
  },
  { timestamps: true },
);
post.index({ community: 1, channel: 1, parent: 1, _id: -1 });
export const CommunityPost = mongoose.model("CommunityPost", post);
