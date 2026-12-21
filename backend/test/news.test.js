import test from "node:test";
import assert from "node:assert/strict";
import { createNewsFeed } from "../src/services/news.js";

const keys = {
  NODE_ENV: "development",
  NEWSDATA_API_KEY: "local-newsdata",
  GNEWS_API_KEY: "local-gnews",
  NEWSAPI_KEY: "local-newsapi",
  NEWS_IMAGES_ENABLED: "true",
};
const request = { category: "general", country: "", q: "", page: 1 };
const story = {
  title: "A headline",
  url: "https://example.org/a",
  source: { name: "Example" },
  publishedAt: "2026-08-03T02:31:00Z",
  image: "https://example.org/photo.jpg",
  description: "A short description",
};
function newsData(token = "token-2") {
  return Response.json({
    status: "success",
    total_results: 30,
    next_page: token,
    results: [
      {
        title: story.title,
        url: story.url,
        media: { image_url: story.image },
        published_at: story.publishedAt,
        meta_description: story.description,
        source: story.source,
      },
    ],
  });
}
const gnews = () => Response.json({ totalArticles: 30, articles: [story] });
const limited = (status = 429) =>
  Response.json(
    { message: "daily quota exceeded" },
    {
      status,
      headers: { "retry-after": "60" },
    },
  );

test("development uses NewsData.io, shares matching requests and keeps tokens private", async () => {
  const calls = [];
  const feed = createNewsFeed({
    env: keys,
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      if (url.hostname === "gnews.io") return gnews();
      return newsData("token-" + (calls.length + 1));
    },
  });
  const filters = {
    ...request,
    country: "in",
    category: "following",
    q: "research",
  };
  const [first, concurrent] = await Promise.all([
    feed(filters, ["science"]),
    feed(filters, ["science"]),
  ]);
  assert.equal(calls.length, 1);
  assert.deepEqual(first, concurrent);
  assert.equal(first.provider, "NewsData.io");
  assert.deepEqual(first.articles, [{ ...story, source: "Example" }]);
  assert.equal(first.sequential, true);
  assert.equal(first.hasMore, true);
  assert.equal(first.totalPages, 3);
  assert.doesNotMatch(JSON.stringify(first), /token-2|local-newsdata/);
  const { url, options } = calls[0];
  assert.equal(url.origin + url.pathname, "https://newsdata.io/api/2/news");
  assert.equal(options.headers["X-ACCESS-KEY"], keys.NEWSDATA_API_KEY);
  assert.equal(url.searchParams.get("category"), "science");
  assert.equal(url.searchParams.get("country"), "in");
  assert.equal(url.searchParams.get("q"), "research");
  assert.equal(url.searchParams.get("image"), "1");
  assert.equal(url.searchParams.has("page"), false);
  await feed(filters, ["science"]);
  await feed({ ...filters, page: 2 }, ["science"]);
  assert.equal(calls[1].url.searchParams.get("page"), "token-2");
  await feed({ ...filters, fresh: true }, ["science"]);
  await feed({ ...filters, page: 2 }, ["science"]);
  assert.equal(calls[3].url.searchParams.get("page"), "token-4");
  await feed({ ...filters, page: 2, country: "gb" }, ["science"]);
  assert.equal(calls[4].url.hostname, "gnews.io");
});

test("quota cooldown applies to other filters and the preferred provider recovers", async () => {
  const calls = [];
  let time = 0;
  const feed = createNewsFeed({
    env: keys,
    now: () => time,
    fetchImpl: async (url) => {
      calls.push(url.hostname);
      if (url.hostname === "newsdata.io")
        return time < 60000 ? limited() : newsData();
      return gnews();
    },
  });
  assert.equal((await feed(request)).provider, "GNews");
  assert.equal((await feed({ ...request, country: "in" })).provider, "GNews");
  time = 61000;
  assert.equal(
    (await feed({ ...request, fresh: true })).provider,
    "NewsData.io",
  );
  assert.deepEqual(calls, [
    "newsdata.io",
    "gnews.io",
    "gnews.io",
    "newsdata.io",
  ]);
});

test("NewsAPI.org is the last development fallback and duplicates are removed", async () => {
  const calls = [];
  const feed = createNewsFeed({
    env: keys,
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      if (url.hostname === "newsdata.io") throw new Error("timeout");
      if (url.hostname === "gnews.io") return limited(403);
      return Response.json({
        status: "ok",
        totalResults: 500,
        articles: [
          { ...story, urlToImage: story.image },
          { ...story, url: story.url + "?utm_medium=referral#more" },
          { ...story, url: "javascript:alert(1)" },
        ],
      });
    },
  });
  const page = await feed({ ...request, category: "ai" });
  assert.equal(page.provider, "NewsAPI.org");
  assert.equal(page.articles.length, 1);
  assert.equal(page.articles[0].image, story.image);
  assert.equal(page.totalPages, 10);
  assert.equal(calls[2].url.pathname, "/v2/everything");
  assert.match(calls[2].url.searchParams.get("q"), /artificial intelligence/);
  assert.equal(calls[2].options.headers["X-Api-Key"], keys.NEWSAPI_KEY);
  assert.ok(!calls[2].url.href.includes(keys.GNEWS_API_KEY));
});

test("outages return only matching cached news for up to six hours", async () => {
  let time = 0;
  const feed = createNewsFeed({
    env: keys,
    now: () => time,
    fetchImpl: async () => (time === 0 ? newsData() : limited()),
  });
  const initial = await feed(request);
  time = 360000;
  const saved = await feed(request);
  assert.deepEqual(saved, { ...initial, stale: true });
  await assert.rejects(feed({ ...request, country: "in" }), { status: 429 });
  time = 7 * 3600000;
  await assert.rejects(feed(request), { status: 429 });
});

test("production never uses development-only keys or returns disabled images", async () => {
  const calls = [];
  const env = { ...keys, NODE_ENV: "production", NEWS_IMAGES_ENABLED: "false" };
  const feed = createNewsFeed({
    env,
    fetchImpl: async (url) => {
      calls.push(url.hostname);
      return gnews();
    },
  });
  await assert.rejects(feed(request), { status: 503 });
  env.NEWS_PRODUCTION_ENABLED = "true";
  const first = await feed(request);
  assert.equal(first.provider, "GNews");
  assert.equal(first.articles[0].image, null);
  assert.deepEqual(calls, ["gnews.io"]);
});

test("a valid empty page does not waste credits on a fallback", async () => {
  let count = 0;
  const feed = createNewsFeed({
    env: keys,
    fetchImpl: async () => {
      count++;
      return Response.json({
        status: "success",
        results: [],
        next_page: null,
        total_results: 0,
      });
    },
  });
  const result = await feed(request);
  assert.equal(result.hasMore, false);
  assert.equal(result.articles.length, 0);
  assert.equal(count, 1);
});
