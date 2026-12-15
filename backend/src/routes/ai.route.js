import { Router } from "express";
import mongoose from "mongoose";
import {
  askAssistant,
  recentChats,
  openChat,
  renameChat,
  deleteChat,
} from "../controllers/assistant.controller.js";
import { protectRoute } from "../middleware/auth.middleware.js";
import { limitRequests } from "../middleware/limits.js";
import { generate, instructions } from "../services/assistant.js";
const router = Router();
const generationLimit = limitRequests(10);
router.use(protectRoute);
router.param("id", (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id))
    return res.status(404).json({ message: "Chat not found." });
  next();
});
router.get("/chats", recentChats);
router.post("/chats", generationLimit, askAssistant);
router.get("/chats/:id", openChat);
router.patch("/chats/:id", renameChat);
router.delete("/chats/:id", deleteChat);
router.post("/", generationLimit, async (req, res) => {
  const { action, text, consent } = req.body ?? {};
  if (consent !== true)
    return res.status(403).json({
      message:
        "Approve sharing the selected text with the configured AI provider.",
    });
  if (
    !Object.hasOwn(instructions, action) ||
    typeof text !== "string" ||
    !text.trim() ||
    text.length > 12000
  )
    return res.status(400).json({
      message: "Choose a writing action and enter up to 12,000 characters.",
    });
  try {
    if (action === "takeaways" && process.env.NEWS_AI_ENABLED !== "true")
      return res.status(503).json({ message: "News processing is disabled." });
    res.json({ text: await generate(action, text) });
  } catch (error) {
    res.status(error.status === 429 ? 429 : 503).json({
      message:
        "AI service unavailable. Check configuration or try again later.",
    });
  }
});
export default router;
