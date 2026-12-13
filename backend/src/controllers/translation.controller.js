import {
  getCatalog,
  isLanguageCode,
  translate,
} from "../services/translation.js";

export async function supportedLanguages(req, res) {
  try {
    res.json({ languages: await getCatalog() });
  } catch (error) {
    res.status(503).json({ message: error.message });
  }
}
export async function translateMessage(req, res) {
  const { text, target = "hi", source = "auto" } = req.body ?? {};
  if (
    typeof text !== "string" ||
    !text.trim() ||
    text.length > 5000 ||
    !isLanguageCode(target) ||
    !(source === "auto" || isLanguageCode(source))
  ) {
    return res.status(400).json({
      message: "Provide up to 5,000 characters and valid language codes.",
    });
  }
  try {
    res.json(await translate(text, source, target));
  } catch (error) {
    res.status(error.status || 503).json({ message: error.message });
  }
}
