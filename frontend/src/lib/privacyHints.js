export function privacyHint(text) {
  if (typeof text !== "string" || !text) return "";
  if (
    /\b(?:\d[ -]?){12,18}\d\b/.test(text) ||
    /\b(?:password|passcode|otp|pin)\s*[:=]\s*\S+/i.test(text)
  )
    return "This text may contain a private number or credential.";
  const links = text.match(/https?:\/\/[^\s<>]+/gi) || [];
  for (const link of links) {
    try {
      const { hostname, username, password } = new URL(link);
      if (
        username ||
        password ||
        /(^|\.)xn--/i.test(hostname) ||
        /^\d+(?:\.\d+){3}$/.test(hostname)
      )
        return "This link uses an unusual address. Check the destination before opening it.";
    } catch {
      /* Text can include incomplete links while typing. */
    }
  }
  if (
    /\b(?:gift cards?|wire transfer|verification code)\b/i.test(text) &&
    /\b(?:urgent(?:ly)?|immediately|right now|keep (?:it|this) secret)\b/i.test(
      text,
    )
  )
    return "This urgent request could be a scam. Confirm with the sender another way.";
  if (links.length >= 4 && new Set(links).size < links.length)
    return "Repeated links may indicate spam.";
  return "";
}
