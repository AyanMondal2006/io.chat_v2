import express from "express";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import User from "../models/User.js";
import { protectRoute } from "../middleware/auth.middleware.js";
import { limitRequests } from "../middleware/limits.js";
import { upsertStreamUser } from "../lib/stream.js";

const router = express.Router();
const allowed = new Set(["fullName", "username", "bio", "photo"]);
const maxBytes = 5 * 1024 * 1024;

function invalid(message) {
  return Object.assign(new Error(message), { status: 400 });
}

async function thumbnail(photo) {
  const header =
    typeof photo === "string" &&
    /^data:image\/(jpeg|png|webp);base64,/.exec(photo);
  if (!header) throw invalid("Choose a JPEG, PNG, or WebP picture.");
  const encoded = photo.slice(header[0].length);
  if (!encoded.length || encoded.length > 4 * Math.ceil(maxBytes / 3))
    throw invalid("Choose a picture of 5 MB or less.");
  const input = Buffer.from(encoded, "base64");
  const signatures = {
    jpeg: input[0] === 255 && input[1] === 216 && input[2] === 255,
    png: input.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex")),
    webp:
      input.toString("ascii", 0, 4) === "RIFF" &&
      input.toString("ascii", 8, 12) === "WEBP",
  };
  if (
    !signatures[header[1]] ||
    input.length > maxBytes ||
    input.toString("base64") !== encoded
  )
    throw invalid("This picture could not be read.");
  try {
    return await sharp(input, {
      limitInputPixels: 48_000_000,
      failOn: "warning",
    })
      .rotate()
      .resize(256, 256, { fit: "cover" })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 85 })
      .toBuffer();
  } catch {
    throw invalid("Choose a readable picture up to 48 megapixels.");
  }
}

function avatarOrigin() {
  const origin =
    process.env.PUBLIC_API_ORIGIN ||
    process.env.RENDER_EXTERNAL_URL ||
    (process.env.NODE_ENV !== "production" &&
      "http://localhost:" + (process.env.PORT || 5001));
  try {
    const url = new URL(origin);
    if (
      url.protocol === "https:" ||
      (process.env.NODE_ENV !== "production" && url.protocol === "http:")
    )
      return url.origin;
  } catch {
    /* A missing origin is a deployment configuration error. */
  }
  throw Object.assign(
    new Error(
      "Picture uploads are unavailable. Configure the public API origin.",
    ),
    { status: 503 },
  );
}

async function updateProfile(req, res, next) {
  const fields = req.body;
  if (
    !fields ||
    typeof fields !== "object" ||
    Array.isArray(fields) ||
    !Object.keys(fields).length ||
    Object.keys(fields).some((key) => !allowed.has(key))
  )
    return res
      .status(400)
      .json({ message: "Choose a profile field to update." });

  const set = {};
  const unset = {};
  try {
    if ("fullName" in fields) {
      if (
        typeof fields.fullName !== "string" ||
        !fields.fullName.trim() ||
        fields.fullName.trim().length > 120
      )
        throw invalid("Enter a display name of 1 to 120 characters.");
      set.fullName = fields.fullName.trim();
    }
    if ("username" in fields) {
      if (
        typeof fields.username !== "string" ||
        !/^(?:[a-zA-Z0-9_]{3,30})?$/.test(fields.username)
      )
        throw invalid(
          "Use 3 to 30 letters, numbers, or underscores for your username.",
        );
      if (fields.username) set.username = fields.username.toLowerCase();
      else unset.username = 1;
    }
    if ("bio" in fields) {
      if (typeof fields.bio !== "string" || fields.bio.length > 1000)
        throw invalid("Keep your bio within 1,000 characters.");
      set.bio = fields.bio.trim();
    }
    if ("photo" in fields) {
      if (fields.photo === null) {
        set.profilePic = "";
        unset.avatarImage = unset.avatarVersion = 1;
      } else {
        const origin = avatarOrigin();
        set.avatarImage = await thumbnail(fields.photo);
        set.avatarVersion = randomBytes(16).toString("hex");
        set.profilePic =
          origin + "/api/avatars/" + req.user.id + "/" + set.avatarVersion;
      }
    }
    const user = await User.findOneAndUpdate(
      { _id: req.user._id, deletionRequested: { $ne: true } },
      { $set: set, $unset: unset },
      { returnDocument: "after", runValidators: true },
    );
    if (!user) return res.status(404).json({ message: "Account unavailable." });
    let warning;
    if (
      ("fullName" in set || "profilePic" in set) &&
      process.env.STREAM_API_KEY &&
      process.env.STREAM_API_SECRET
    ) {
      try {
        await upsertStreamUser({
          id: user.id,
          name: user.fullName,
          image: user.profilePic || "",
        });
      } catch {
        warning =
          "Your profile is saved. Chat will sync it when you next open a conversation.";
      }
    }
    return res.json({ user, warning });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.username)
      return res
        .status(409)
        .json({ message: "That username is already taken." });
    if (error.status)
      return res.status(error.status).json({ message: error.message });
    return next(error);
  }
}

router.patch(
  "/account/profile",
  protectRoute,
  limitRequests(15),
  express.json({ limit: "7mb" }),
  updateProfile,
);
router.get("/avatars/:id/:version", async (req, res) => {
  const { id, version } = req.params;
  if (!/^[a-f\d]{24}$/i.test(id) || !/^[a-f\d]{32}$/.test(version))
    return res.sendStatus(404);
  const user = await User.findOne({
    _id: id,
    avatarVersion: version,
    deletionRequested: { $ne: true },
  }).select("_id +avatarImage");
  if (!user?.avatarImage) return res.sendStatus(404);
  return res.type("jpeg").send(user.avatarImage);
});
export default router;
