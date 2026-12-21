import { Router } from "express";
import { protectRoute } from "../middleware/auth.middleware.js";
import { limitRequests } from "../middleware/limits.js";
import { newsFeed, topics } from "../services/news.js";
import { generate } from "../services/assistant.js";
const router = Router();
router.get("/", protectRoute, limitRequests(20), async (req, res) => {
  const {
    category = "following",
    country = "",
    q = "",
    page = "1",
    fresh = "0",
  } = req.query;
  if (
    ![...topics, "following", "general"].includes(category) ||
    typeof country !== "string" ||
    (country && !/^[a-z]{2}$/.test(country)) ||
    typeof q !== "string" ||
    q.length > 100 ||
    !["0", "1"].includes(fresh) ||
    !/^([1-9]\d?|100)$/.test(page)
  )
    return res.status(400).json({ message: "Invalid news filters." });
  try {
    res.json(
      await newsFeed(
        { category, country, q, page: Number(page), fresh: fresh === "1" },
        req.user.preferences?.interests || [],
      ),
    );
  } catch (error) {
    res
      .status(error.status || 502)
      .json({
        message: error.status ? error.message : "Could not load the news feed.",
      });
  }
});
router.post("/briefing", protectRoute, limitRequests(5), async (req, res) => {
  if (process.env.NEWS_AI_ENABLED !== "true")
    return res.status(503).json({ message: "News processing is disabled." });
  const { headlines, consent } = req.body || {};
  if (consent !== true)
    return res.status(403).json({ message: "Approval is required." });
  if (
    !Array.isArray(headlines) ||
    !headlines.length ||
    headlines.length > 10 ||
    !headlines.every(
      (h) => typeof h === "string" && h.trim() && h.length <= 1500,
    )
  )
    return res.status(400).json({ message: "Provide up to ten headlines." });
  try {
    const ids = JSON.parse(
      await generate(
        "briefing",
        JSON.stringify(headlines.map((title, index) => ({ index, title }))),
      ),
    );
    if (
      !Array.isArray(ids) ||
      !ids.length ||
      !ids.every((i) => Number.isInteger(i) && i >= 0 && i < headlines.length)
    )
      throw new Error();
    res.json({ indices: [...new Set(ids)].slice(0, 5) });
  } catch {
    res
      .status(503)
      .json({
        message:
          "Briefing unavailable. The original headlines are available below.",
      });
  }
});
export default router;
