import { upsertStreamUser } from "../lib/stream.js";
import User from "../models/User.js";
import { signIn, signOut } from "../lib/session.js";

const AVATAR_API_URL =
  process.env.AVATAR_API_URL || "https://avatar-api-seven.vercel.app";

// Get a random avatar from your Avatar API with robust fallback
async function getRandomAvatar() {
  try {
    const response = await fetch(`${AVATAR_API_URL}/api/avatars/random`, {
      signal: AbortSignal.timeout(6000),
    });

    if (response.ok) {
      const data = await response.json();
      if (data.success && data.avatar?.imageUrl) {
        return data.avatar.imageUrl;
      }
    }
  } catch (error) {
    console.warn(
      "External Avatar API unavailable, using fallback:",
      error.message,
    );
  }

  // High quality deterministic/random fallback avatar
  const randomSeed = Math.random().toString(36).substring(7);
  return `https://api.dicebear.com/7.x/adventurer/svg?seed=${randomSeed}`;
}

export async function getRandomAvatarHandler(req, res) {
  try {
    const avatarUrl = await getRandomAvatar();
    res.status(200).json({ success: true, avatarUrl });
  } catch (error) {
    console.error("Error in getRandomAvatarHandler:", error.message);
    const randomSeed = Math.random().toString(36).substring(7);
    res.status(200).json({
      success: true,
      avatarUrl: `https://api.dicebear.com/7.x/adventurer/svg?seed=${randomSeed}`,
    });
  }
}

export async function signup(req, res) {
  const { email, password, fullName } = req.body ?? {};

  try {
    if (
      ![email, password, fullName].every(
        (value) => typeof value === "string" && value.trim(),
      ) ||
      email.length > 254 ||
      fullName.length > 120 ||
      Buffer.byteLength(password) > 72
    ) {
      return res.status(400).json({
        message: "All fields are required",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters",
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email)) {
      return res.status(400).json({
        message: "Invalid email format",
      });
    }

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(400).json({
        message: "Email already exists, please use a different one",
      });
    }

    // Generate random avatar using your new API
    const randomAvatar = await getRandomAvatar();

    const newUser = await User.create({
      email,
      fullName,
      password,
      profilePic: randomAvatar,
    });

    try {
      await upsertStreamUser({
        id: newUser._id.toString(),
        name: newUser.fullName,
        image: newUser.profilePic || "",
      });

      console.log(`Stream user created for ${newUser.fullName}`);
    } catch (error) {
      console.log("Error creating Stream user:", error.message);
    }

    const token = await signIn(res, newUser);
    res.status(201).json({
      success: true,
      user: newUser,
      token,
    });
  } catch (error) {
    console.log("Error in sign up controller:", error.message);

    res.status(500).json({
      message: "Internal Server Error",
    });
  }
}

export async function login(req, res) {
  try {
    const { email, password } = req.body ?? {};

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email ||
      !password ||
      email.length > 254
    ) {
      return res.status(400).json({
        message: "All fields are required",
      });
    }

    const user = await User.findOne({
      email,
      deletionRequested: { $ne: true },
    }).select("+password");

    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const isPasswordCorrect = await user.matchPassword(password);

    if (!isPasswordCorrect) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const token = await signIn(res, user);
    res.status(200).json({
      success: true,
      user,
      token,
    });
  } catch (error) {
    console.log("Error in login controller:", error.message);

    res.status(500).json({
      message: "Internal Server Error",
    });
  }
}

export const logout = signOut;

export async function onboard(req, res) {
  try {
    const userId = req.user._id;

    const { fullName, bio, nativeLanguage, learningLanguage, location } =
      req.body;

    if (
      !fullName ||
      !bio ||
      !nativeLanguage ||
      !learningLanguage ||
      !location
    ) {
      return res.status(400).json({
        message: "All fields are required",
        missingFields: [
          !fullName && "fullName",
          !bio && "bio",
          !nativeLanguage && "nativeLanguage",
          !learningLanguage && "learningLanguage",
          !location && "location",
        ].filter(Boolean),
      });
    }

    if (
      ![fullName, bio, nativeLanguage, learningLanguage, location].every(
        (value) =>
          typeof value === "string" && value.trim() && value.length <= 1000,
      )
    ) {
      return res.status(400).json({ message: "Enter a valid profile." });
    }
    const { profilePic } = req.body;
    if (
      profilePic &&
      (typeof profilePic !== "string" ||
        profilePic.length > 2048 ||
        !/^https?:\/\//i.test(profilePic))
    ) {
      return res.status(400).json({ message: "Invalid profile image URL." });
    }
    const updateUser = await User.findByIdAndUpdate(
      userId,
      {
        fullName,
        bio,
        nativeLanguage,
        learningLanguage,
        location,
        ...(profilePic !== undefined && { profilePic }),
        ...(profilePic !== undefined && profilePic !== req.user.profilePic && {
          $unset: { avatarVersion: 1, avatarImage: 1 },
        }),
        isOnboarded: true,
      },
      { returnDocument: "after", runValidators: true },
    );

    if (!updateUser) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    try {
      await upsertStreamUser({
        id: updateUser._id.toString(),
        name: updateUser.fullName,
        image: updateUser.profilePic || "",
      });

      console.log(
        `Stream user updated after onboarding for ${updateUser.fullName}`,
      );
    } catch (streamError) {
      console.log(
        "Error updating Stream user during onboarding:",
        streamError.message,
      );
    }

    res.status(200).json({
      success: true,
      user: updateUser,
    });
  } catch (error) {
    console.error("Onboarding error:", error.name);

    res.status(500).json({
      message: "Internal Server Error",
    });
  }
}
