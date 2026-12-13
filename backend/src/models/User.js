import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
      select: false,
    },
    bio: {
      type: String,
      default: "",
    },
    username: { type: String, match: /^[a-z0-9_]{3,30}$/ },
    avatarImage: { type: Buffer, select: false },
    avatarVersion: { type: String, select: false },
    profilePic: {
      type: String,
      default: "",
    },
    nativeLanguage: {
      type: String,
      default: "",
    },
    learningLanguage: {
      type: String,
      default: "",
    },
    location: {
      type: String,
      default: "",
    },
    isOnboarded: {
      type: Boolean,
      default: false,
    },
    deletionRequested: { type: Boolean, default: false, select: false },
    deletionLease: { type: Date, select: false },
    deletionTask: { type: String, select: false },
    streamExport: { type: String, select: false },
    blocked: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    preferences: {
      discoverable: { type: Boolean, default: true },
      learningGoal: String,
      contactMode: String,
      allowFocusFrom: [String],
      language: { type: String, default: "hi" },
      autoTranslate: { type: Boolean, default: false },
      learnHistory: { type: Boolean, default: false },
      lowBandwidth: { type: Boolean, default: false },
      privacyHints: { type: Boolean, default: false },
      focusUntil: Date,
      interests: [String],
    },
    friends: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, value) {
        delete value.password;
        delete value.avatarImage;
        delete value.avatarVersion;
        delete value.deletionLease;
        delete value.deletionTask;
        delete value.streamExport;
        delete value.deletionRequested;
        return value;
      },
    },
  },
);

userSchema.index({ deletionRequested: 1, deletionLease: 1 });
userSchema.index({ isOnboarded: 1, _id: 1 });
userSchema.index({ username: 1 }, {
  unique: true,
  partialFilterExpression: { username: { $type: "string" } },
});

userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;

  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  const isPasswordCorrect = await bcrypt.compare(
    enteredPassword,
    this.password,
  );
  return isPasswordCorrect;
};

const User = mongoose.model("User", userSchema);

export default User;
