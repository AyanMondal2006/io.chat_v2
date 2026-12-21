import { configuredProviders } from "./newsProviders.js";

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

const minute = 60_000;
const cacheTime = 5 * minute;
const staleTime = 6 * 60 * minute;

function failure(status, message) {
  return Object.assign(new Error(message), { status });
}

function filters({ category, q, country }, interests, env) {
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
  if (query.length > 200)
    throw failure(400, "Narrow the search or select fewer topics.");
  return {
    category: direct ? selected[0] : "",
    country,
    query,
    images: env.NEWS_IMAGES_ENABLED === "true",
    aiAllowed: env.NEWS_AI_ENABLED === "true",
  };
}

function safeUrl(value) {
  try {
    const url = new URL(value);
    if (
      !["https:", "http:"].includes(url.protocol) ||
      url.username ||
      url.password
    )
      return null;
    return url.href;
  } catch {
    return null;
  }
}

function normalize(rows, images) {
  const articles = [];
  const seen = new Set();
  for (const row of rows) {
    const url = safeUrl(row.url);
    const title = typeof row.title === "string" && row.title.trim();
    const source = typeof row.source === "string" && row.source.trim();
    if (
      !url ||
      !title ||
      title === "[Removed]" ||
      !source ||
      typeof row.publishedAt !== "string" ||
      !Number.isFinite(Date.parse(row.publishedAt))
    )
      continue;
    const identity = new URL(url);
    identity.hash = "";
    for (const name of [...identity.searchParams.keys()])
      if (/^(utm_|fbclid$|gclid$)/i.test(name))
        identity.searchParams.delete(name);
    if (seen.has(identity.href)) continue;
    seen.add(identity.href);
    articles.push({
      title,
      description: typeof row.description === "string" ? row.description : "",
      source,
      url,
      image: images ? safeUrl(row.image) : null,
      publishedAt: row.publishedAt,
    });
    if (articles.length === 10) break;
  }
  if (rows.length && !articles.length) throw new Error("Invalid news articles");
  return articles;
}

function retryTime(provider, response, data, now) {
  const dailyLimit =
    provider.name === "GNews" &&
    response.status === 403 &&
    /quota|daily limit/i.test(JSON.stringify(data));
  if (
    !dailyLimit &&
    response.status !== 429 &&
    !["rateLimited", "apiKeyExhausted"].includes(data?.code)
  )
    return null;
  const value = response.headers.get("retry-after");
  if (value) {
    const timestamp = /^\d+$/.test(value)
      ? now + Number(value) * 1000
      : Date.parse(value);
    if (Number.isFinite(timestamp) && timestamp > now) return timestamp;
  }
  if (provider.name === "GNews") {
    // GNews distinguishes short rate limits from daily quota exhaustion.
    if (dailyLimit) {
      const midnight = new Date(now);
      return midnight.setUTCHours(24, 0, 0, 0);
    }
    if (response.status === 429) return now + 1000;
  }
  return now + 15 * minute;
}

export function createNewsFeed({
  env = process.env,
  fetchImpl = fetch,
  now = Date.now,
} = {}) {
  const cache = new Map();
  const pending = new Map();
  const limitedUntil = new Map();

  async function load(providers, options, token, key, cached) {
    const { page, images, aiAllowed } = options;
    let quota = false;
    for (const provider of providers) {
      if (provider.sequential && page > 1 && !token) continue;
      if (limitedUntil.get(provider.name) > now()) {
        quota = true;
        continue;
      }
      try {
        const { url, headers } = provider.request(options, token, env);
        const response = await fetchImpl(url, {
          headers,
          signal: AbortSignal.timeout(8000),
          redirect: "error",
        });
        const data = await response.json().catch(() => null);
        const retryAt = retryTime(provider, response, data, now());
        if (retryAt !== null) {
          quota = true;
          limitedUntil.set(provider.name, retryAt);
          continue;
        }
        if (!response.ok || !data) continue;
        const { articles: rows, total, next } = provider.parse(data);
        const articles = normalize(rows, images);
        const available = Math.ceil(Number(total) / 10) || page;
        const totalPages = Math.min(
          100,
          provider.sequential
            ? next
              ? Math.max(available, page + 1)
              : page
            : available,
        );
        const timestamp = now();
        const result = {
          articles,
          provider: provider.name,
          sequential: !!provider.sequential,
          fetchedAt: new Date(timestamp).toISOString(),
          page,
          totalPages,
          hasMore: page < totalPages,
          aiAllowed,
        };
        if (!cache.has(key) && cache.size >= 256)
          cache.delete(cache.keys().next().value);
        // Keep NewsData's opaque continuation token server-side, scoped to this filter and page.
        cache.set(key, { result, timestamp, next, token });
        return result;
      } catch {
        // A timeout or malformed response must not expose a provider URL or API key.
      }
    }
    if (cached && now() - cached.timestamp < staleTime)
      return { ...cached.result, stale: true };
    if (quota)
      throw failure(
        429,
        "News provider quota reached. Please try again later.",
      );
    if (
      page > 1 &&
      !token &&
      providers.every((provider) => provider.sequential)
    )
      throw failure(409, "News pagination expired. Return to the first page.");
    throw failure(
      502,
      "News providers are unavailable. Please try again later.",
    );
  }

  return async function newsFeed(request, interests = []) {
    const providers = configuredProviders(env);
    if (!providers.length)
      throw failure(503, "News is unavailable until a provider is configured.");
    const options = filters(request, interests, env);
    const { page, fresh } = request;
    const keyFor = (number) => JSON.stringify([options, number]);
    const key = keyFor(page);
    if (pending.has(key)) return pending.get(key);
    const cached = cache.get(key);
    const previous = cache.get(keyFor(page - 1));
    const token =
      previous && now() - previous.timestamp < staleTime
        ? previous.next
        : undefined;
    if (
      !fresh &&
      cached &&
      cached.token === token &&
      now() - cached.timestamp < cacheTime
    )
      return cached.result;
    const result = load(providers, { ...options, page }, token, key, cached);
    pending.set(key, result);
    try {
      return await result;
    } finally {
      pending.delete(key);
    }
  };
}

export const newsFeed = createNewsFeed();
