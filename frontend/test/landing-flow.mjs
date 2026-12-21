import assert from "node:assert/strict";
import { join } from "node:path";

export async function verifyLanding(browser, url, screenshotDir) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.route(
      (location) => !["127.0.0.1", "localhost"].includes(location.hostname),
      (route) => route.abort(),
    );
    await page.route("**/api/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("/auth/me"))
        return route.fulfill({ status: 401, json: { message: "Unauthorized" } });
      if (path.endsWith("/auth/refresh"))
        return route.fulfill({ status: 401, json: {} });
      return route.fulfill({ json: [] });
    });

    await page.goto(url + "/");
    await page
      .getByRole("heading", { name: /Real conversations/ })
      .waitFor({ timeout: 8000 });

    // Verify Hero interactive conversation stage
    await page.getByRole("tab", { name: "Japanese" }).click();
    await page.getByText(/Haruka Sato/).waitFor();
    await page.getByRole("button", { name: "Fix all (3)" }).click();
    await page.getByRole("button", { name: "Applied · Reset" }).waitFor();
    await page
      .getByText("Yes, the transcript helped me learn fast.")
      .first()
      .waitFor();
    await page
      .getByRole("button", { name: "Preview Ocean chat wallpaper" })
      .click();
    await page.getByRole("button", { name: "Auto-Translate: On" }).click();
    await page.getByRole("button", { name: "Auto-Translate: Off" }).waitFor();
    await page.getByRole("button", { name: "Auto-Translate: Off" }).click();

    // Verify 6-Module Workspace Explorer tabs
    const showcase = page.getByRole("region", {
      name: /Six connected workspaces/,
    });
    await showcase.getByRole("tab", { name: /Language AI/ }).click();
    await showcase
      .getByRole("heading", { name: "Translation, Grammar & AI Writing" })
      .waitFor();
    await showcase.getByRole("tab", { name: /Video Calls/ }).click();
    await showcase
      .getByRole("heading", { name: "HD Video Calls & Consented Captions" })
      .waitFor();

    // Verify Feature Atlas filter buttons
    const atlas = page.getByRole("region", {
      name: /Everything shipped inside io\.chat/,
    });
    assert.equal(await atlas.getByRole("article").count(), 18);
    await atlas.getByRole("button", { name: "Chat & Calls" }).click();
    assert.equal(await atlas.getByRole("article").count(), 5);
    await atlas.getByRole("button", { name: /All Features/ }).click();
    assert.equal(await atlas.getByRole("article").count(), 18);

    // Check desktop horizontal overflow
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (screenshotDir) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(150);
      await page.screenshot({
        path: join(screenshotDir, "landing-desktop.png"),
        fullPage: false,
      });
    }

    // Verify mobile viewport responsiveness & menu
    await page.setViewportSize({ width: 360, height: 800 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(150);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (screenshotDir) {
      await page.screenshot({
        path: join(screenshotDir, "landing-mobile.png"),
        fullPage: false,
      });
    }

    // Verify navigation from Landing -> Login -> Overview back to Landing
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("link", { name: "Sign in" }).first().click();
    await page.waitForURL("**/login");
    await page.getByRole("heading", { name: "Welcome back." }).waitFor();
    await page.getByRole("link", { name: "Overview" }).click();
    await page.waitForURL(url + "/");
    await page.getByRole("heading", { name: /Real conversations/ }).waitFor();

    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

export async function verifyUpgradedPages(browser, url, screenshotDir) {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));

    await page.route(
      (location) => !["127.0.0.1", "localhost"].includes(location.hostname),
      (route) => route.abort(),
    );
    await page.route("**/api/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("/auth/me"))
        return route.fulfill({
          json: {
            user: {
              _id: "ui-tester",
              fullName: "Ayan Mondal",
              username: "ayan",
              nativeLanguage: "bengali",
              learningLanguage: "spanish",
              isOnboarded: true,
              preferences: { language: "es", learnHistory: true },
            },
          },
        });
      if (path.endsWith("/users/friends"))
        return route.fulfill({
          json: [
            {
              _id: "f1",
              fullName: "Elena Morales",
              username: "elena_es",
              nativeLanguage: "spanish",
              learningLanguage: "english",
            },
          ],
        });
      if (path.endsWith("/users/discover"))
        return route.fulfill({
          json: {
            items: [
              {
                _id: "u2",
                fullName: "Haruka Sato",
                username: "haruka",
                nativeLanguage: "japanese",
                learningLanguage: "english",
                location: "Tokyo, Japan",
                bio: "Practicing conversational English!",
              },
            ],
            next: null,
          },
        });
      if (path.endsWith("/workspace/learning-progress"))
        return route.fulfill({
          json: {
            counts: {
              grammar: { week: 4, total: 18 },
              vocabulary: { week: 7, total: 24 },
              exercise: { week: 2, total: 9 },
            },
            mistakes: [{ _id: "Spelling", count: 3 }],
          },
        });
      if (path.endsWith("/workspace/entries"))
        return route.fulfill({
          json: {
            items: [
              {
                _id: "e1",
                kind: "vocabulary",
                text: "clarify — To make an idea easier to understand.",
                createdAt: new Date().toISOString(),
              },
            ],
            next: null,
          },
        });
      if (path.endsWith("/communities"))
        return route.fulfill({
          json: {
            items: [
              {
                _id: "c1",
                name: "Spanish-English Cafe",
                description: "Daily voice & writing exchange",
                visibility: "public",
                joined: true,
                memberCount: 18,
                channels: ["general"],
              },
            ],
            next: null,
          },
        });
      if (path.endsWith("/chat/languages"))
        return route.fulfill({
          json: {
            languages: [
              { code: "es", name: "Spanish" },
              { code: "hi", name: "Hindi" },
            ],
          },
        });
      if (path.endsWith("/workspace/due"))
        return route.fulfill({ json: { items: [] } });
      if (path.endsWith("/users/outgoing-friend-requests"))
        return route.fulfill({ json: [] });
      if (path.endsWith("/chat/unread"))
        return route.fulfill({ json: { channels: [] } });
      return route.fulfill({ json: [] });
    });

    await page.goto(url + "/");
    await page.getByText(/Welcome back, Ayan/).waitFor();
    await page.getByRole("heading", { name: "Your Friends" }).waitFor();
    if (screenshotDir) {
      await page.screenshot({
        path: join(screenshotDir, "home-desktop.png"),
      });
    }

    await page.goto(url + "/studio");
    await page.getByRole("heading", { name: "Language Studio" }).waitFor();
    await page.getByText("Your learning report").waitFor();
    if (screenshotDir) {
      await page.screenshot({
        path: join(screenshotDir, "studio-desktop.png"),
      });
    }

    await page.goto(url + "/community");
    await page.getByText("Spanish-English Cafe").waitFor();
    await page.goto(url + "/saved");
    await page.getByRole("heading", { name: "Saved Messages" }).waitFor();
    await page.goto(url + "/calls");
    await page.getByRole("heading", { name: "Calls" }).waitFor();

    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}
