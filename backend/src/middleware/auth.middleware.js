import { active, requestToken } from "../lib/session.js";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

export const protectRoute = async (req, res, next) => {
  try {
    const token = requestToken(req);

    if (!token) {
      return res
        .status(401)
        .json({ message: "Unauthorized - No token provided" });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY, {
      algorithms: ["HS256"],
    });

    if (!decoded?.userId) {
      return res.status(401).json({ message: "Unauthorized - Invalid token" });
    }

    const [valid, user] = await Promise.all([
      active(token, decoded),
      User.findOne({
        _id: decoded.userId,
        deletionRequested: { $ne: true },
      }).select("-password"),
    ]);
    if (!valid) {
      return res.status(401).json({ message: "Unauthorized - Invalid token" });
    }
    if (!user) {
      return res.status(401).json({ message: "Unauthorized - User not found" });
    }

    req.user = user;

    next();
  } catch (error) {
    if (
      error instanceof jwt.JsonWebTokenError ||
      error instanceof jwt.NotBeforeError
    )
      return res
        .status(401)
        .json({ message: "Session expired or invalid. Sign in again." });
    console.error("Session lookup failed:", error.name);
    res.status(500).json({ message: "Internal Server Error" });
  }
};
