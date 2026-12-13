import express from "express";
import { protectRoute } from "../middleware/auth.middleware.js";
import {
  getRecommendedUsers,
  getMyFriends,
  sendFriendRequest,
  acceptFriendRequest,
  getFriendRequests,
  getOutgoingFriendReqs,
} from "../controllers/user.controller.js";

import { discover } from "../controllers/discovery.controller.js";
import { block, report } from "../controllers/safety.controller.js";
import { limitRequests } from "../middleware/limits.js";
const router = express.Router();

// apply auth middleware to all routes
router.use(protectRoute);

router.post("/:id/block", limitRequests(20), block);
router.post("/:id/report", limitRequests(5), report);
router.get("/discover", discover);
router.get("/", getRecommendedUsers);
router.get("/friends", getMyFriends);

router.post("/friend-request/:id", limitRequests(20), sendFriendRequest);
router.put("/friend-request/:id/accept", acceptFriendRequest);

router.get("/friend-requests", getFriendRequests);
router.get("/outgoing-friend-requests", getOutgoingFriendReqs);

export default router;
