const named = [
  "technology",
  "business",
  "science",
  "sports",
  "entertainment",
  "health",
  "nation",
  "world",
];
const searched = {
  ai: '"artificial intelligence"',
  space: "space OR astronomy",
  finance: "finance",
  education: "education",
  careers: "career OR internship",
  politics: "politics",
};
export const topics = [...named, ...Object.keys(searched)];
const cache = new Map();
function safeUrl(value) {
  try {
    const u = new URL(value);
    return ["https:", "http:"].includes(u.protocol) ? u.href : null;
  } catch {
    return null;
  }
}
export async function newsFeed({ category, country, q, page }, interests) {
  if (
    !process.env.GNEWS_API_KEY ||
    (process.env.NODE_ENV === "production" &&
      process.env.NEWS_PRODUCTION_ENABLED !== "true")
  )
    throw Object.assign(
      new Error("News is unavailable until a provider is configured."),
      { status: 503 },
    );
  const selected =
    category === "following"
      ? interests
      : category === "general"
        ? []
        : [category];
  const direct = selected.length === 1 && named.includes(selected[0]);
  const words = selected.map((key) => searched[key] || key).join(" OR ");
  const query = [!direct && words ? "(" + words + ")" : "", q]
    .filter(Boolean)
    .join(" AND ");
  const endpoint = direct || !query ? "top-headlines" : "search";
  const url = new URL(
    (process.env.GNEWS_BASE_URL || "https://gnews.io/api/v4").replace(
      /\/+$/,
      "",
    ) +
      "/" +
      endpoint,
  );
  const params = new URLSearchParams({
    lang: "en",
    page: String(page),
    max: "10",
    nullable: "image,description,content",
  });
  if (direct) params.set("category", selected[0]);
  if (country) params.set("country", country);
  if (query) params.set("q", query);
  if (query.length > 200)
    throw Object.assign(
      new Error("Narrow the search or select fewer topics."),
      { status: 400 },
    );
  const key = endpoint + "?" + params;
  const cached = cache.get(key);
  if (cached?.until > Date.now()) return cached.result;
  params.set("apikey", process.env.GNEWS_API_KEY);
  url.search = params;
  const result = (async () => {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok)
      throw Object.assign(
        new Error(
          response.status === 429
            ? "News provider quota reached."
            : "News provider is unavailable.",
        ),
        { status: response.status === 429 ? 429 : 502 },
      );
    const data = await response.json();
    if (!Array.isArray(data.articles)) throw new Error("Invalid news response");
    const articles = data.articles
      .filter(
        (a) =>
          typeof a?.title === "string" &&
          a.source?.name &&
          safeUrl(a.url) &&
          Number.isFinite(Date.parse(a.publishedAt)),
      )
      .map((a) => ({
        title: a.title,
        description: typeof a.description === "string" ? a.description : "",
        source: a.source.name,
        url: safeUrl(a.url),
        image:
          process.env.NEWS_IMAGES_ENABLED === "true" ? safeUrl(a.image) : null,
        publishedAt: a.publishedAt,
      }));
    return {
      articles,
      fetchedAt: new Date().toISOString(),
      page,
      hasMore: page < 100 && page * 10 < Number(data.totalArticles),
      aiAllowed: process.env.NEWS_AI_ENABLED === "true",
    };
  })().catch((error) => {
    cache.delete(key);
    throw error;
  });
  if (cache.size >= 256) cache.delete(cache.keys().next().value);
  cache.set(key, { until: Date.now() + 300000, result });
  return result;
}
