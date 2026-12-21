const newsData = {
  name: "NewsData.io",
  key: "NEWSDATA_API_KEY",
  sequential: true,
  request({ category, country, query, images }, token, env) {
    const url = new URL("https://newsdata.io/api/2/news");
    const params = url.searchParams;
    params.set("language", "en");
    params.set("size", "10");
    if (images) params.set("image", "1");
    if (category)
      params.set("category", category === "nation" ? "domestic" : category);
    if (country) params.set("country", country);
    if (query) params.set("q", query);
    if (token) params.set("page", token);
    return { url, headers: { "X-ACCESS-KEY": env.NEWSDATA_API_KEY } };
  },
  parse(data) {
    if (data.status !== "success" || !Array.isArray(data.results))
      throw new Error("Invalid NewsData.io response");
    return {
      total: data.total_results,
      next: data.next_page || null,
      articles: data.results.map((row) => ({
        title: row?.title,
        description: row?.meta_description,
        source: row?.source?.name,
        url: row?.url,
        image: row?.media?.image_url,
        publishedAt: row?.published_at,
      })),
    };
  },
};

const gnews = {
  name: "GNews",
  key: "GNEWS_API_KEY",
  request({ category, country, query, page }, token, env) {
    const base = (env.GNEWS_BASE_URL || "https://gnews.io/api/v4").replace(
      /\/+$/,
      "",
    );
    const url = new URL(
      base + (category || !query ? "/top-headlines" : "/search"),
    );
    const params = url.searchParams;
    params.set("lang", "en");
    params.set("page", String(page));
    params.set("max", "10");
    params.set("nullable", "image,description,content");
    if (category) params.set("category", category);
    if (country) params.set("country", country);
    if (query) params.set("q", query);
    params.set("apikey", env.GNEWS_API_KEY);
    return { url };
  },
  parse(data) {
    return {
      total: data.totalArticles,
      articles: data.articles.map((row) => ({
        ...row,
        source: row?.source?.name,
      })),
    };
  },
};

const newsApi = {
  name: "NewsAPI.org",
  key: "NEWSAPI_KEY",
  request({ category, country, query, page }, token, env) {
    const keyword = ["nation", "world"].includes(category);
    const q = [keyword && category, query].filter(Boolean).join(" AND ");
    const search = q && !country && (!category || keyword);
    const url = new URL(
      "https://newsapi.org/v2/" + (search ? "everything" : "top-headlines"),
    );
    const params = url.searchParams;
    params.set("pageSize", "10");
    params.set("page", String(page));
    if (q) params.set("q", q);
    if (search) {
      params.set("language", "en");
      params.set("sortBy", "publishedAt");
    } else {
      params.set("category", category && !keyword ? category : "general");
      if (country) params.set("country", country);
    }
    return { url, headers: { "X-Api-Key": env.NEWSAPI_KEY } };
  },
  parse(data) {
    if (data.status !== "ok") throw new Error("Invalid NewsAPI.org response");
    return {
      total: Math.min(data.totalResults, 100),
      articles: data.articles.map((row) => ({
        ...row,
        source: row?.source?.name,
        image: row?.urlToImage,
      })),
    };
  },
};

export function configuredProviders(env) {
  // The extra free keys are for local development only.
  const local = ["development", "test"].includes(env.NODE_ENV);
  if (env.NODE_ENV === "production" && env.NEWS_PRODUCTION_ENABLED !== "true")
    return [];
  return (local ? [newsData, gnews, newsApi] : [gnews]).filter((provider) =>
    env[provider.key]?.trim(),
  );
}
