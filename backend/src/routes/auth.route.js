import express from "express";
import {
  signup,
  logout,
  login,
  onboard,
  getRandomAvatarHandler,
} from "../controllers/auth.controller.js";
import { protectRoute } from "../middleware/auth.middleware.js";

import { refresh } from "../lib/session.js";
import { limitRequests } from "../middleware/limits.js";
const authLimit = limitRequests(30);
const router = express.Router();

router.post("/signup", authLimit, signup);
router.post("/login", authLimit, login);
router.post("/refresh", authLimit, refresh);
router.post("/logout", logout);
router.get("/random-avatar", authLimit, getRandomAvatarHandler);

router.post("/onboarding", protectRoute, onboard);

// check if user is logged in or not
router.get("/me", protectRoute, (req, res) => {
  res.status(200).json({ success: true, user: req.user });
});

export default router;
