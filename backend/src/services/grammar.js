// Resolve common agreement mistakes as one edit. Two different LanguageTool
// matches can otherwise suggest changing both sides of the same agreement.
function demonstrative(match) {
  const [, subject, space, verb] = match;
  const near = /^th(?:is|ese)$/i.test(subject);
  const past = /^(?:was|were)$/i.test(verb);
  const phrase = (word, auxiliary) =>
    subject[0] + word.slice(1) + space + auxiliary;
  const singular = phrase(near ? "this" : "that", past ? "was" : "is");
  const plural = phrase(near ? "these" : "those", past ? "were" : "are");
  const rest = match.input.slice(match.index + match[0].length);
  if (/^\s+an?\s+(?!(few|couple|lot|number)\b)/i.test(rest)) return [singular];
  if (/^\s+(many|several|both|two|three|four|five)\b/i.test(rest))
    return [plural];
  return [singular, plural];
}

const offlineRules = [
  [
    /\b(this|that|these|those)([ \t]+)(is|was|are|were)\b/gi,
    (m) =>
      /^(this|that)$/i.test(m[1]) === /^(is|was)$/i.test(m[3])
        ? []
        : demonstrative(m),
    "Match the subject and verb to the number of things you mean.",
  ],
  [
    /\b(he|she|it)([ \t]+)(are|were|have|don't)\b/gi,
    (m) =>
      m[1] +
      m[2] +
      { are: "is", were: "was", have: "has", "don't": "doesn't" }[
        m[3].toLowerCase()
      ],
    "Use a singular verb with this subject.",
  ],
  [
    /\b(we|they|you)([ \t]+)(is|was|has|doesn't)\b/gi,
    (m) =>
      m[1] +
      m[2] +
      { is: "are", was: "were", has: "have", "doesn't": "don't" }[
        m[3].toLowerCase()
      ],
    "Make the verb agree with the subject.",
  ],
  [
    /\b[Ii]([ \t]+)(has|is|are|doesn't)\b/g,
    (m) =>
      "I" +
      m[1] +
      { has: "have", is: "am", are: "am", "doesn't": "don't" }[m[2]],
    "Use the first-person verb form with I.",
  ],
  [
    /\b(he|she|it)([ \t]+)go\b/gi,
    (m) => m[1] + m[2] + "goes",
    "Use goes for a third-person singular subject.",
  ],
  [/\b[Ii] am agree\b/g, () => "I agree", "Agree is already a verb."],
  [
    /\bto (speaks|writes|reads|learns|knows)\b/gi,
    (m) => m[0].slice(0, -1),
    "Use the base form of the verb after “to”.",
  ],
  [
    /\b[Tt]eh\b/g,
    (m) => m[0][0] + "he",
    "Check the spelling of “the”.",
    "Spelling",
  ],
  [
    /\bi\b/g,
    () => "I",
    "Capitalize the English pronoun “I”.",
    "Capitalization",
  ],
  [
    / +([,.!?])/g,
    (m) => m[1],
    "Remove the space before the punctuation mark.",
    "Punctuation",
  ],
];

function offlineMatches(text) {
  return offlineRules.flatMap(
    ([pattern, replace, message, category = "Grammar"]) =>
      Array.from(text.matchAll(pattern), (m) => {
        // Avoid questions ("Where did he go?"), subjunctives ("if she were")
        // and embedded phrases whose subject cannot be inferred locally.
        if (
          category === "Grammar" &&
          !m[0].startsWith("to ") &&
          !/(?:^|[.!?\n])[\t "'“]*$/.test(text.slice(0, m.index))
        )
          return null;
        const values = [replace(m)].flat();
        if (!values.length) return null;
        return {
          offset: m.index,
          length: m[0].length,
          message,
          replacements: values.map((value) => ({ value })),
          localCategory: category,
        };
      }).filter(Boolean),
  );
}

function protectedSpans(text) {
  const pattern =
    /`{3}[\s\S]*?`{3}|`[^`\n]*`|(?:https?:\/\/|www\.)\S+|[\w.+-]+@[\w.-]+|[@#][\p{L}\p{N}_]+|\b\w+(?:[._/]\w+)+\b|\b(?:[a-z]+[A-Z]\w*|[A-Z]{2,}\w*|\w*\d\w*)\b|\p{Extended_Pictographic}[\uFE0F\p{Emoji_Modifier}\u200D\p{Extended_Pictographic}]*/gu;
  return Array.from(text.matchAll(pattern), (m) => [
    m.index,
    m.index + m[0].length,
  ]);
}

function isSpelling(rule) {
  return (
    rule?.issueType === "misspelling" ||
    /spell|typo|morfologik/i.test(
      [rule?.id, rule?.category?.id, rule?.category?.name].join(" "),
    )
  );
}

export function review(text, matches, provider, warning) {
  const protectedText = protectedSpans(text);
  const issues = [];
  const candidates = [...offlineMatches(text), ...matches].filter(Boolean);
  candidates.sort((a, b) => a.offset - b.offset || b.length - a.length);
  for (const match of candidates) {
    const { offset, length, rule } = match;
    const end = offset + length;
    const previous = issues.at(-1);
    if (
      !Number.isInteger(offset) ||
      !Number.isInteger(length) ||
      offset < 0 ||
      length < 0 ||
      end > text.length ||
      (previous &&
        (offset === previous.offset ||
          offset < previous.offset + previous.length)) ||
      protectedText.some(([start, stop]) => offset < stop && end > start)
    )
      continue;
    const originalText = text.slice(offset, end);
    const spelling = match.localCategory === "Spelling" || isSpelling(rule);
    if (spelling && !match.localCategory && /\p{Lu}/u.test(originalText))
      continue;
    const suggestions = [
      ...new Set(
        (Array.isArray(match.replacements) ? match.replacements : [])
          .map((r) => r?.value)
          .filter((v) => typeof v === "string" && v !== originalText),
      ),
    ].slice(0, 4);
    const category = match.localCategory || rule?.category?.name || "Grammar";
    const issue = {
      offset,
      length,
      originalText,
      suggestions,
      message: match.message || "Review this wording.",
      category,
      spelling,
      canApply: suggestions.length === 1,
    };
    // Neighbouring grammar changes can be alternative repairs. Leave both
    // for individual review rather than guessing how to combine them.
    if (
      previous &&
      !previous.spelling &&
      !spelling &&
      !match.localCategory &&
      !text.slice(previous.offset + previous.length, offset).trim()
    ) {
      previous.canApply = false;
      issue.canApply = false;
    }
    issues.push(issue);
  }
  const correctedText = issues.reduceRight(
    (value, issue) =>
      issue.canApply
        ? value.slice(0, issue.offset) +
          issue.suggestions[0] +
          value.slice(issue.offset + issue.length)
        : value,
    text,
  );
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
        return review(text, [], "Basic English checks");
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
  return review(text, [], "Basic English checks", warning);
}
