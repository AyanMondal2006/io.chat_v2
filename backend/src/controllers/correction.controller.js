import { checkEnglish } from "../services/grammar.js";

export async function correctEnglish(req, res) {
  const { text, mode = "manual" } = req.body ?? {};
  if (
    typeof text !== "string" ||
    !text.trim() ||
    text.length > 5000 ||
    !["manual", "auto"].includes(mode)
  ) {
    return res
      .status(400)
      .json({
        message:
          "Enter between 1 and 5,000 characters and choose a valid check mode.",
      });
  }
  res.json(await checkEnglish(text, mode === "manual"));
}
