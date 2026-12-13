const offlineRules = [
  [
    /\b(he|she|it) don't\b/gi,
    (m) => m[1] + " doesn't",
    "Use “doesn't” with he, she or it.",
  ],
  [
    /\bto (speaks|writes|reads|learns|knows)\b/gi,
    (m) => m[0].slice(0, -1),
    "Use the base form of the verb after “to”.",
  ],
  [
    /\bteh\b/gi,
    (m) => (m[0][0] === "T" ? "The" : "the"),
    "Check the spelling of “the”.",
  ],
  [/\bi\b/g, () => "I", "Capitalize the English pronoun “I”."],
  [/ +([,.!?])/g, (m) => m[1], "Remove the space before the punctuation mark."],
];

function offlineMatches(text) {
  return offlineRules.flatMap(([pattern, replace, message]) =>
    Array.from(text.matchAll(pattern), (m) => ({
      offset: m.index,
      length: m[0].length,
      message,
      replacements: [{ value: replace(m) }],
    })),
  );
}

export function review(text, matches, provider, warning) {
  const issues = [];
  let cursor = 0;
  let corrected = "";
  for (const match of [...matches].sort(
    (a, b) => a.offset - b.offset || b.length - a.length,
  )) {
    const { offset, length } = match;
    if (
      !Number.isInteger(offset) ||
      !Number.isInteger(length) ||
      length < 0 ||
      offset < cursor ||
      offset + length > text.length
    )
      continue;
    const originalText = text.slice(offset, offset + length);
    const suggestions = (match.replacements || [])
      .map((r) => r.value)
      .filter((v) => typeof v === "string" && v !== originalText)
      .slice(0, 4);
    issues.push({
      offset,
      length,
      originalText,
      suggestions,
      message: match.message || "Review this wording.",
      category: match.rule?.category?.name || "Grammar",
    });
    corrected += text.slice(cursor, offset) + (suggestions[0] ?? originalText);
    cursor = offset + length;
  }
  const correctedText = corrected + text.slice(cursor);
  return {
    originalText: text,
    correctedText,
    issues,
    hasCorrections: correctedText !== text,
    provider,
    warning,
  };
}

export async function checkEnglish(text, manual) {
  const publicUrl = "https://api.languagetool.org/v2/check";
  const url = process.env.LANGUAGETOOL_URL || (manual ? publicUrl : "");
  let warning;
  if (url) {
    try {
      const publicService = new URL(url).hostname === "api.languagetool.org";
      if (publicService && !manual)
        return review(text, offlineMatches(text), "Basic English checks");
      const body = new URLSearchParams({ text, language: "en-US" });
      if (
        !publicService &&
        process.env.LANGUAGETOOL_USERNAME &&
        process.env.LANGUAGETOOL_API_KEY
      ) {
        body.set("username", process.env.LANGUAGETOOL_USERNAME);
        body.set("apiKey", process.env.LANGUAGETOOL_API_KEY);
      }
      const response = await fetch(url, {
        method: "POST",
        redirect: "error",
        body,
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error("Provider unavailable");
      const { matches } = await response.json();
      if (!Array.isArray(matches)) throw new Error("Invalid provider response");
      return review(text, matches, "LanguageTool");
    } catch {
      warning = "LanguageTool is unavailable. Basic English checks are active.";
    }
  }
  return review(text, offlineMatches(text), "Basic English checks", warning);
}
