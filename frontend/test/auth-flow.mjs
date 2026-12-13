import assert from "node:assert/strict";
import { join } from "node:path";

export async function verifyAuth(browser, url, screenshotDir) {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const requests = [];
    let currentUser = null;
    let loginAllowed = false;
    const profileChanges = [];
    await page.route(
      (url) => !["127.0.0.1", "localhost"].includes(url.hostname),
      (route) => route.abort(),
    );
    await page.route("**/api/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("/account/profile")) {
        assert.equal(route.request().method(), "PATCH");
        const fields = route.request().postDataJSON();
        profileChanges.push(fields);
        if (fields.username === "taken")
          return route.fulfill({
            status: 409,
            json: { message: "That username is already taken." },
          });
        const { photo, ...text } = fields;
        Object.assign(currentUser, text);
        if (photo !== undefined) currentUser.profilePic = photo || "";
        return route.fulfill({ json: { user: currentUser } });
      }
      if (path.endsWith("/users/discover") || path.endsWith("/workspace/due"))
        return route.fulfill({ json: { items: [], next: null } });
      if (path.endsWith("/chat/unread"))
        return route.fulfill({ json: { channels: [] } });
      if (path.endsWith("/chat/languages"))
        return route.fulfill({
          json: {
            languages: [
              { code: "hi", name: "Hindi" },
              { code: "mr", name: "Marathi" },
            ],
          },
        });
      if (path.endsWith("/workspace/preferences")) {
        currentUser.preferences = {
          ...currentUser.preferences,
          ...route.request().postDataJSON(),
        };
        return route.fulfill({ json: { user: currentUser } });
      }
      if (path.endsWith("/account/export"))
        return route.fulfill({
          contentType: "application/x-ndjson",
          body: JSON.stringify({ type: "profile", value: currentUser }) + "\n",
        });
      if (path.endsWith("/auth/logout")) {
        currentUser = null;
        return route.fulfill({ json: { message: "Signed out." } });
      }
      if (path.endsWith("/auth/me"))
        return route.fulfill({
          status: currentUser ? 200 : 401,
          json: { user: currentUser },
        });
      if (path.endsWith("/auth/refresh"))
        return route.fulfill({ status: 401, json: {} });
      if (path.endsWith("/auth/signup") || path.endsWith("/auth/login")) {
        requests.push(route.request().postDataJSON());
        if (path.endsWith("/auth/login") && !loginAllowed)
          return route.fulfill({
            status: 401,
            json: { message: "Invalid email or password" },
          });
        currentUser = {
          _id: "auth-tester",
          fullName: "Test Member",
          isOnboarded: loginAllowed,
        };
        return route.fulfill({
          status: loginAllowed ? 200 : 201,
          json: { user: currentUser, token: "test-session" },
        });
      }
      return route.fulfill({ json: [] });
    });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(url + "/login");
    const email = page.getByLabel("Email address");
    const password = page.getByLabel("Password", { exact: true });
    await email.waitFor();
    const mark = page.locator(".auth-brand img");
    await mark.evaluate((img) => img.decode());
    assert.equal(
      await mark.getAttribute("src"),
      await page.locator('link[rel="icon"]').getAttribute("href"),
    );
    assert.equal(await page.locator(".auth-brand").innerText(), "io.chat");
    assert.equal(await email.getAttribute("autocomplete"), "email");
    assert.equal(
      await page
        .locator(".auth-print")
        .evaluate((el) => getComputedStyle(el).animationName),
      "none",
    );
    if (screenshotDir)
      await page.screenshot({
        path: join(screenshotDir, "iochat-login-desktop.png"),
      });
    await page.evaluate(() => localStorage.setItem("iochat-theme", "light"));
    await page.reload();
    await email.waitFor();
    assert.equal(
      await page.locator("[data-theme]").first().getAttribute("data-theme"),
      "light",
    );
    if (screenshotDir)
      await page.screenshot({
        path: join(screenshotDir, "iochat-login-light.png"),
      });
    await page.getByRole("button", { name: "Sign in" }).click();
    assert.equal(requests.length, 0);
    await email.fill("member@example.test");
    await password.fill("sample-password");
    await page.getByRole("button", { name: "Show password" }).click();
    assert.equal(await password.getAttribute("type"), "text");
    await page.getByRole("button", { name: "Hide password" }).click();
    await password.press("Enter");
    await page
      .getByRole("alert")
      .getByText("Invalid email or password")
      .waitFor();
    assert.equal(await password.inputValue(), "sample-password");
    await page.getByRole("link", { name: "Create an account" }).click();
    await page.getByLabel("Full name").waitFor();
    await page.setViewportSize({ width: 360, height: 750 });
    await page.evaluate(() => (document.documentElement.scrollTop = 0));
    assert.equal(await page.locator(".auth-art").isVisible(), false);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (screenshotDir)
      await page.screenshot({
        path: join(screenshotDir, "iochat-signup-mobile.png"),
      });
    await page.getByLabel("Full name").fill("Test Member");
    await email.fill("member@example.test");
    await password.fill("sample-password");
    const create = page.getByRole("button", { name: "Create account" });
    await create.click();
    assert.equal(requests.length, 1);
    await page.getByRole("checkbox").check();
    await create.click();
    await page.waitForURL("**/onboarding");
    await page
      .getByRole("heading", { name: "Complete Your Profile" })
      .waitFor();
    assert.deepEqual(requests[1], {
      email: "member@example.test",
      password: "sample-password",
      fullName: "Test Member",
    });
    currentUser = null;
    loginAllowed = true;
    await page.goto(url + "/login");
    await email.fill("member@example.test");
    await password.fill("sample-password");
    await password.press("Enter");
    await page.waitForURL(url + "/");
    await page.getByRole("heading", { name: "Your Friends" }).waitFor();
    assert.equal(requests.length, 3);
    await page.getByRole("button", { name: "Open navigation" }).click();
    const drawer = page.getByRole("dialog", { name: "Main navigation" });
    await drawer.getByRole("link", { name: "Edit profile" }).click();
    await page.getByRole("heading", { name: "Edit profile" }).waitFor();
    assert.equal(await drawer.isVisible(), false);
    const displayName = page.getByLabel("Display name");
    const username = page.getByLabel("Username", { exact: true });
    const bio = page.getByLabel("Bio", { exact: true });
    const saveProfile = page.getByRole("button", { name: "Save changes" });
    assert.equal(await displayName.inputValue(), "Test Member");
    assert.equal(await saveProfile.isDisabled(), true);
    await displayName.fill("Unsaved");
    await page.getByRole("button", { name: "Discard changes" }).click();
    assert.equal(await displayName.inputValue(), "Test Member");
    await displayName.fill("Ayan Mondal");
    await username.fill("taken");
    await bio.fill("Learning Spanish.");
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jpQAAAABJRU5ErkJggg==",
      "base64",
    );
    const choosing = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Change profile picture" }).click();
    await (
      await choosing
    ).setFiles({ name: "local.png", mimeType: "image/png", buffer: png });
    const preview = page
      .getByRole("button", { name: "Change profile picture" })
      .locator("img");
    assert.match(await preview.getAttribute("src"), /^blob:/);
    assert.equal(profileChanges.length, 0);
    await saveProfile.click();
    await page
      .getByRole("alert")
      .getByText("That username is already taken.")
      .waitFor();
    assert.equal(await bio.inputValue(), "Learning Spanish.");
    await username.fill("ayan_mondal");
    await saveProfile.click();
    await page.getByText("Profile saved.").waitFor();
    assert.equal(
      profileChanges[1].photo,
      "data:image/png;base64," + png.toString("base64"),
    );
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.setViewportSize({ width: 1280, height: 800 });
    const profileLink = page.getByRole("link", { name: "Edit profile" });
    await profileLink.getByText("Ayan Mondal").waitFor();
    await profileLink.getByText("@ayan_mondal").waitFor();
    assert.equal(
      await profileLink.locator("img").getAttribute("src"),
      profileChanges[1].photo,
    );
    await page.reload();
    await displayName.waitFor();
    assert.equal(await bio.inputValue(), "Learning Spanish.");
    await page.getByRole("button", { name: "Toggle sidebar" }).click();
    await profileLink.focus();
    await profileLink.press("Enter");
    await page.getByRole("button", { name: "Remove photo" }).click();
    await saveProfile.click();
    await page.getByText("Profile saved.").waitFor();
    assert.deepEqual(profileChanges[2], { photo: null });
    await profileLink.getByText("AM", { exact: true }).waitFor();
    await page.setViewportSize({ width: 360, height: 750 });
    await page.goto(url + "/settings");
    const language = page.getByLabel("Translation language");
    await Promise.all([
      page.waitForResponse((res) =>
        res.url().endsWith("/workspace/preferences"),
      ),
      language.selectOption("mr"),
    ]);
    await page.reload();
    await language.waitFor();
    assert.equal(await language.inputValue(), "mr");
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download account data" }).click();
    assert.equal(
      (await downloadPromise).suggestedFilename(),
      "io-chat-data.jsonl",
    );
    await page.getByRole("button", { name: "Open navigation" }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Log out" })
      .click();
    await page.waitForURL("**/login");
    await email.waitFor();
    assert.deepEqual(errors, []);
    assert.equal(
      await page.evaluate(() => localStorage.getItem("iochat_token")),
      null,
    );
  } finally {
    await context.close();
  }
}
