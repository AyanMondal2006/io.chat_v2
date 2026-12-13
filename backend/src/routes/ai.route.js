import { Router } from "express";
import { protectRoute } from "../middleware/auth.middleware.js";
import { limitRequests } from "../middleware/limits.js";
import { generate, instructions } from "../services/assistant.js";
const router = Router();
router.post("/", protectRoute, limitRequests(10), async (req, res) => {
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
