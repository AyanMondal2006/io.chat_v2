import assert from "node:assert/strict";
import { join } from "node:path";

export async function verifyNews(browser, url, screenshots) {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 960 },
  });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const requests = [];
  const bookmarks = [];
  const articles = Array.from({ length: 10 }, (_, i) => ({
    source: "The Daily Observer",
    title:
      [
        "How a new generation of students is changing the way we learn languages",
        "Researchers map the connections between speech and memory",
        "A new way to study the night sky",
        "Meet the people behind the latest public art installations",
        "Local libraries expand their weekend reading programs",
        "Inside the engineering behind next year's electric vehicles",
      ][i] || "More headlines from around the world " + i,
    description:
      "Explore the latest findings and what they mean for the community.",
    url: "https://example.com/story/" + i,
    image: url + "/auth-conversation.webp?article=" + i,
    publishedAt: "2026-08-02T12:30:00Z",
  }));
  const otherBatch = (pageNumber) =>
    articles.map((article, i) => ({
      ...article,
      title:
        pageNumber === 2 && i < 2
          ? articles[i + 4].title + " – local reports"
          : `Story ${i + 1} from batch ${pageNumber}`,
      url: `https://example.com/batch/${pageNumber}/${i}`,
      image: url + "/auth-conversation.webp?article=" + pageNumber + "-" + i,
    }));
  let lowBandwidth = false;
  let batch = articles;
  let sequential = true;
  let unavailable = false;
  let imageRequests = 0;
  await page.route(
    (location) => location.origin !== url && location.hostname !== "localhost",
    (route) => route.abort(),
  );
  await page.route("**/auth-conversation.webp?article=*", (route) => {
    imageRequests++;
    return route.continue();
  });
  await page.route("**/api/**", (route) => {
    const request = route.request();
    const { pathname, searchParams } = new URL(request.url());
    if (pathname === "/api/auth/me")
      return route.fulfill({
        json: {
          user: {
            _id: "news-reader",
            fullName: "News Reader",
            isOnboarded: true,
            preferences: { lowBandwidth },
          },
        },
      });
    if (pathname === "/api/workspace/entries" && request.method() === "POST")
      bookmarks.push(request.postDataJSON());
    if (pathname === "/api/news") {
      requests.push(searchParams);
      const number = Number(searchParams.get("page"));
      const totalPages = searchParams.get("country") === "in" ? 1 : 12;
      if (unavailable)
        return route.fulfill({
          status: 429,
          json: { message: "News provider quota reached." },
        });
      return route.fulfill({
        json: {
          articles: number === 1 ? batch : otherBatch(number),
          fetchedAt: new Date(
            1750000000000 + 1000 * requests.length,
          ).toISOString(),
          aiAllowed: true,
          provider: sequential ? "NewsData.io" : "GNews",
          sequential,
          stale: searchParams.get("country") === "in",
          totalPages,
          hasMore: number < totalPages,
        },
      });
    }
    return route.fulfill({ json: [] });
  });
  try {
    await page.clock.install();
    await page.goto(url + "/news");
    const featured = page.getByRole("region", { name: "Featured stories" });
    const story = featured.getByRole("link");
    const button = (name) =>
      featured.getByRole("button", { name, exact: true });
    const refresh = page.getByRole("button", { name: "Refresh", exact: true });
    const cards = page.getByRole("article");
    await story.getByText(articles[0].title).waitFor();
    await featured
      .locator("img")
      .evaluateAll((images) =>
        Promise.all(images.map((image) => image.decode())),
      );
    await cards.nth(9).waitFor();
    assert.equal(await cards.count(), 10);
    assert.equal(await featured.locator("img").count(), 10);
    assert.equal(await cards.locator("img").count(), 10);
    assert.equal(
      await cards.first().locator("a img").getAttribute("src"),
      otherBatch(2)[0].image,
    );
    assert.equal(await story.getAttribute("href"), articles[0].url);
    assert.equal(
      await cards.first().getByRole("link").getAttribute("href"),
      otherBatch(2)[0].url,
    );
    const initial = requests.length;
    const pagination = page.getByRole("navigation", { name: "News pages" });
    await page.getByText(/NewsData.io · Last fetched/).waitFor();
    assert.equal(
      await pagination.getByRole("button", { name: "Page 3" }).count(),
      0,
    );
    assert.equal(requests.at(-1).get("fresh"), "0");
    if (screenshots)
      await page.screenshot({ path: join(screenshots, "news-desktop.png") });
    await page.clock.fastForward(7100);
    await story.getByText(articles[1].title).waitFor();
    await button("Pause featured stories").click();
    await page.mouse.move(0, 0);
    await page.clock.fastForward(7200);
    assert.equal(await story.getAttribute("href"), articles[1].url);
    await button("Previous story").click();
    assert.equal(await story.getAttribute("href"), articles[0].url);
    await button("Show story 10").click();
    assert.equal(await story.getAttribute("href"), articles[9].url);
    await button("Next story").click();
    assert.equal(await story.getAttribute("href"), articles[0].url);
    await button("Show story 3").click();
    assert.equal(await story.getAttribute("href"), articles[2].url);
    await button("Bookmark").click();
    await page.getByText("Saved to your workspace.").waitFor();
    assert.equal(bookmarks[0].url, articles[2].url);
    await button("Share to chat").click();
    await featured.getByText("Add a friend to share this article.").waitFor();
    assert.equal(requests.length, initial);
    await button("Show story 1").click();
    await page.clock.fastForward(5000);
    await page.setViewportSize({ width: 360, height: 820 });
    assert.ok(
      await page
        .locator("main")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
    if (screenshots)
      await page.screenshot({ path: join(screenshots, "news-mobile.png") });
    await button("Show story 10").click();
    assert.equal(await story.getAttribute("href"), articles[9].url);
    await button("Show story 2").click();
    assert.equal(await story.getAttribute("href"), articles[1].url);

    batch = articles.map((item, i) => ({
      ...item,
      image: i === 0 ? url + "/broken.png" : i === 1 ? null : item.image,
    }));
    await refresh.click();
    await story.getByText(articles[2].title).waitFor();
    assert.equal(requests.at(-1).get("fresh"), "1");
    await cards.nth(9).waitFor();
    assert.equal(await cards.count(), 10);
    assert.equal(await cards.locator("img").count(), 8);
    await cards.getByText(articles[0].title).waitFor();
    await cards.getByText(articles[1].title).waitFor();
    await page
      .getByText("Loading more headlines…")
      .waitFor({ state: "hidden" });
    const afterRefresh = requests.length;
    sequential = false;
    batch = [
      {
        ...articles[0],
        url: "https://example.com/latest",
        title: "Latest update",
      },
      ...articles.slice(1),
    ];
    await page.clock.fastForward(300100);
    await story.getByText("Latest update").waitFor();
    await page
      .getByText("Loading more headlines…")
      .waitFor({ state: "hidden" });
    await cards.nth(9).waitFor();
    assert.equal(requests.length, afterRefresh + 2);
    assert.equal(await story.getAttribute("href"), batch[0].url);

    await page.getByText(/GNews · Last fetched/).waitFor();
    assert.equal(requests.at(-1).get("fresh"), "0");
    await pagination.getByRole("button", { name: "Page 3" }).click();
    await story.getByText(otherBatch(5)[0].title, { exact: true }).waitFor();
    await cards.getByText(otherBatch(6)[0].title, { exact: true }).waitFor();
    assert.deepEqual(
      requests.slice(-2).map((params) => params.get("page")),
      ["5", "6"],
    );
    await pagination.getByRole("button", { name: "Next page" }).click();
    await story.getByText(otherBatch(7)[0].title, { exact: true }).waitFor();

    batch = articles.map((item) => ({ ...item, image: null }));
    await page.getByLabel("Country").selectOption("in");
    await cards.getByText(articles[0].title).waitFor();
    await cards.nth(9).waitFor();
    assert.equal(requests.at(-1).get("country"), "in");
    await page.getByText(/Showing saved headlines/).waitFor();
    assert.equal(await featured.count(), 0);
    unavailable = true;
    await refresh.click();
    await page.getByText(/Showing the previous results/).waitFor();
    assert.equal(await cards.count(), 10);

    lowBandwidth = true;
    unavailable = false;
    batch = articles;
    const priorImages = imageRequests;
    await page.reload();
    await cards.nth(9).waitFor();
    assert.equal(await featured.count(), 0);
    assert.equal(imageRequests, priorImages);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}
