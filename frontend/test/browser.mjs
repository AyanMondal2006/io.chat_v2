import { test } from "node:test";
import assert from "node:assert/strict";
import { simulateConversation } from "./stream-fixture.mjs";
import { verifyAuth } from "./auth-flow.mjs";
import { verifyNews } from "./news-flow.mjs";
import { verifyLanding, verifyUpgradedPages } from "./landing-flow.mjs";
import { verifyAssistant, verifyWallpaper } from "./assistant-flow.mjs";
import { chromium, firefox, webkit } from "playwright-core";
import { createServer } from "vite";
import { fileURLToPath } from "node:url";

test("responsive navigation, keyboard, chat/call failure routes and consented draft review", async (t) => {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const server = await createServer({
    root,
    envDir: false,
    define: {
      "import.meta.env.VITE_STREAM_API_KEY": JSON.stringify("local-test"),
    },
    server: { watch: null, hmr: false, host: "127.0.0.1", port: 0 },
    logLevel: "error",
  });
  await server.listen();
  t.after(() => server.close());
  const name = process.env.TEST_BROWSER || "chrome";
  const engine = { firefox, webkit }[name] || chromium;
  const browser = await engine.launch({
    ...(engine === chromium && { channel: name }),
    headless: true,
    timeout: 20000,
  });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.route(
    (url) => !["localhost", "127.0.0.1"].includes(url.hostname),
    (route) => route.abort(),
  );
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  const url = "http://127.0.0.1:" + server.httpServer.address().port;
  await t.test("landing page interactive demos, modules, filters and navigation", () =>
    verifyLanding(browser, url, process.env.TEST_SCREENSHOT_DIR),
  );
  await t.test("upgraded dashboard, studio, community, saved and calls pages", () =>
    verifyUpgradedPages(browser, url, process.env.TEST_SCREENSHOT_DIR),
  );
  await t.test("featured news, refresh and fallback cards", () =>
    verifyNews(browser, url, process.env.TEST_SCREENSHOT_DIR),
  );
  await t.test(
    "login, signup, profile edits in the drawer and sidebar, settings and logout",
    () => verifyAuth(browser, url, process.env.TEST_SCREENSHOT_DIR),
  );
  await t.test(
    "call captions require both participants and a fresh response for every phrase",
    async () => {
      await page.goto(url + "/test/captions.html");
      const speaker = page.getByRole("region", { name: "speaker" });
      const listener = page.getByRole("region", { name: "listener" });
      await speaker.locator("summary").click();
      await listener.locator("summary").click();
      const start = speaker.getByRole("button", {
        name: "Caption my next phrase",
      });
      await speaker.getByRole("checkbox").check();
      assert.equal(await start.isDisabled(), true);
      await listener.getByRole("checkbox").check();
      await start.click();
      await page.waitForFunction(() => window.captionFixture.starts === 1);
      await page.evaluate(() => window.captionFixture.finish("Local caption"));
      await listener.getByText("Local caption", { exact: true }).waitFor();
      await listener.getByRole("checkbox").uncheck();
      await speaker.getByText("Waiting for partner consent.").waitFor();
      await page.evaluate(() => window.captionFixture.finish("Late result"));
      assert.deepEqual(await page.evaluate(() => window.captionFixture.lines), [
        "Local caption",
      ]);
      await listener.getByRole("checkbox").check();
      await page.evaluate(() =>
        window.captionFixture.drop.push("phrase-permission"),
      );
      await start.click();
      await speaker
        .getByText("Partner unavailable. Request the phrase again.")
        .waitFor();
      assert.equal(await page.evaluate(() => window.captionFixture.starts), 1);
    },
  );
  const user = { _id: "test-a", fullName: "Local Tester", isOnboarded: true };
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    const data = path.endsWith("/auth/me")
      ? { user }
      : path.endsWith("/friend-requests")
        ? { incomingReqs: [], acceptedReqs: [] }
        : [];
    return route.fulfill({
      json: data,
      status: path.endsWith("/chat/token") ? 503 : 200,
    });
  });
  await t.test(
    "notifications keep usable requests when a profile is missing",
    async () => {
      const list = "**/api/users/friend-requests";
      const accept = "**/api/users/friend-request/incoming/accept";
      const missingSender = { _id: "missing-sender", sender: null };
      const missingRecipient = { _id: "missing-recipient", recipient: null };
      const data = {
        incomingReqs: [
          missingSender,
          {
            _id: "incoming",
            sender: {
              _id: "sender",
              fullName: "Pending Friend",
              profilePic: null,
            },
          },
        ],
        acceptedReqs: [
          missingRecipient,
          {
            _id: "accepted",
            recipient: {
              _id: "recipient",
              fullName: "Accepted Friend",
              profilePic: null,
            },
          },
        ],
      };
      await page.route(list, (route) => route.fulfill({ json: data }));
      await page.route(accept, (route) => {
        assert.equal(route.request().method(), "PUT");
        data.incomingReqs = [missingSender];
        return route.fulfill({ json: { message: "Friend request accepted" } });
      });
      try {
        await page.goto(url + "/notifications");
        await page
          .getByRole("heading", { name: "Pending Friend" })
          .waitFor({ timeout: 5000 });
        await page.getByRole("heading", { name: "Accepted Friend" }).waitFor();
        await page
          .getByRole("heading", { name: "Friend Requests 1" })
          .waitFor();
        const button = page.getByRole("button", {
          name: "Accept",
          exact: true,
        });
        assert.equal(await button.count(), 1);
        await button.click();
        await button.waitFor({ state: "hidden" });
        await page.getByRole("heading", { name: "New Connections" }).waitFor();
        data.acceptedReqs = [missingRecipient];
        await page.reload();
        await page
          .getByRole("heading", { name: "No Notifications yet" })
          .waitFor();
        assert.equal(
          await page.getByRole("heading", { name: "New Connections" }).count(),
          0,
        );
      } finally {
        await page.unroute(list);
        await page.unroute(accept);
      }
    },
  );
  await page.goto(url + "/chat");
  for (const [width, height] of [
    [360, 800],
    [390, 844],
    [768, 1024],
    [1024, 768],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    if (width < 1024) {
      const trigger = page.getByRole("button", { name: "Open navigation" });
      await trigger.click();
      const dialog = page.getByRole("dialog", { name: "Main navigation" });
      assert.equal(await dialog.isVisible(), true);
      await page.keyboard.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      await page.waitForFunction(
        () =>
          document.activeElement?.getAttribute("aria-label") ===
          "Open navigation",
      );
      await trigger.click();
      await dialog
        .getByRole("link", { name: "Notifications", exact: true })
        .click({ timeout: 6000 })
        .catch(async (error) => {
          const state = await page.evaluate(() => ({
            path: location.pathname,
            dialogOpen: document.querySelector("dialog.mobile-drawer")?.open,
            active: document.activeElement?.outerHTML.slice(0, 150),
          }));
          throw new Error(
            error.message + " at width " + width + " " + JSON.stringify(state),
          );
        });
      await dialog.waitFor({ state: "hidden" });
      await page.waitForURL("**/notifications");
      // Wait for the lazy route to replace the compact chat header before the next resize.
      await page
        .getByRole("heading", { name: "Notifications", exact: true })
        .waitFor();
    } else {
      await page.getByRole("button", { name: "Toggle sidebar" }).click();
      assert.equal(
        await page.getByRole("navigation", { name: "Sections" }).isVisible(),
        true,
      );
    }
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
  }
  await page.goto(url + "/chat/test-b");
  await page.getByText("Unable to connect to chat").waitFor();
  await page.goto(url + "/call/local");
  await page.getByRole("button", { name: "Retry call" }).waitFor();
  await page.getByText("This call link is invalid for your account.").waitFor();
  await page.goto(url + "/test/composer.html");
  const draft = page.getByRole("textbox");
  await draft.fill("draft one");
  await page.waitForTimeout(800);
  assert.equal(await page.evaluate(() => window.grammarRequests.length), 0);
  await page.getByRole("checkbox").check();
  await draft.fill("draft two");
  await draft.fill("draft three");
  await page.getByText("Review this word.").waitFor();
  assert.deepEqual(await page.evaluate(() => window.grammarRequests), [
    "draft three",
  ]);
  assert.equal(await draft.inputValue(), "draft three");
  await draft.fill("new text");
  assert.equal(
    await page.getByRole("button", { name: "Use revised draft" }).count(),
    0,
  );
  await page.getByRole("button", { name: "Use revised draft" }).click();
  assert.equal(await draft.inputValue(), "Edited");
  await t.test(
    "reopen, search, rename, continue and delete assistant conversations",
    () => verifyAssistant(page, url),
  );
  const stream = await simulateConversation(page);
  await page.route("**/api/users/friends", (route) =>
    route.fulfill({
      json: [
        {
          _id: "test-b",
          fullName: stream.peer.name,
          nativeLanguage: "Spanish",
        },
        { _id: "test-c", fullName: "Another friend", nativeLanguage: "German" },
      ],
    }),
  );
  await page.route("**/api/chat/unread", (route) =>
    route.fulfill({
      json: { channels: [{ id: "test-a-test-c", unread: 2 }] },
    }),
  );
  await t.test(
    "chat prepares in parallel, retries temporary failures and respects denied access",
    async () => {
      const tokenPath = "**/api/chat/token";
      const roomPath = "**/api/chat/conversations/test-b";
      const watchPath = "**/channels/messaging/test-a-test-b/query*";
      const started = Promise.withResolvers();
      let tokens = 0,
        rooms = 0,
        watches = 0;
      const offline = (route) =>
        route.fulfill({ status: 503, json: { message: "Temporary outage" } });
      const tokenHandler = async (route) => {
        await started.promise;
        return ++tokens === 1 ? offline(route) : route.fallback();
      };
      const roomHandler = (route) => {
        started.resolve();
        if (++rooms === 1) return offline(route);
        if (rooms === 3)
          return route.fulfill({
            status: 403,
            json: {
              message: "This conversation requires a mutual friendship.",
            },
          });
        return route.fallback();
      };
      const watchHandler = (route) => {
        assert.equal(
          new URL(route.request().url()).searchParams.get("api_key"),
          "fixture-public-key",
        );
        return ++watches === 1 ? offline(route) : route.fallback();
      };
      await page.route(tokenPath, tokenHandler);
      await page.route(roomPath, roomHandler);
      await page.route(watchPath, watchHandler);
      try {
        const room = page.getByRole("region", {
          name: "Conversation",
          exact: true,
        });
        const message = room.getByText("Local conversation history", {
          exact: true,
        });
        await page.goto(url + "/chat/test-b");
        await message.waitFor({ timeout: 12000 });
        assert.deepEqual([tokens, rooms, watches], [2, 2, 2]);
        await page.reload();
        await room
          .getByText("This conversation requires a mutual friendship.")
          .waitFor({ timeout: 6000 });
        assert.deepEqual([rooms, watches], [3, 2]);
        await room.getByRole("button", { name: "Try again" }).click();
        await message.waitFor({ timeout: 6000 });
        assert.deepEqual([rooms, watches], [4, 3]);
      } finally {
        started.resolve();
        await page.unroute(tokenPath, tokenHandler);
        await page.unroute(roomPath, roomHandler);
        await page.unroute(watchPath, watchHandler);
      }
    },
  );
  const translations = [];
  await page.route("**/api/chat/translate", (route) => {
    translations.push(route.request().postDataJSON());
    return translations.length === 1
      ? route.fulfill({
          status: 503,
          json: { message: "Translation service is unavailable." },
        })
      : route.fulfill({
          json: {
            source: "en",
            target: "hi",
            translatedText: "स्थानीय बातचीत",
          },
        });
  });
  await page.goto(url + "/chat");
  const list = page.getByRole("region", { name: "Conversations", exact: true });
  const room = page.getByRole("region", { name: "Conversation", exact: true });
  await list
    .getByText("Local conversation history")
    .waitFor({ timeout: 12000 });
  await list.getByRole("button", { name: "New chat" }).click();
  await list.getByRole("searchbox").fill("spanish");
  await list.getByText(stream.peer.name).waitFor();
  assert.equal(await list.getByText("Another friend").count(), 0);
  await list.getByRole("button", { name: "Back to chats" }).click();
  await list.getByRole("button", { name: "Unread 1" }).click();
  await list.getByText("Another friend").waitFor();
  assert.equal(await list.getByText(stream.peer.name).count(), 0);
  await list.getByRole("button", { name: "All", exact: true }).click();
  await list
    .getByRole("button", { name: "Favorite " + stream.peer.name })
    .click();
  await list.getByRole("button", { name: "Favorites" }).click();
  assert.equal(await list.getByText("Another friend").count(), 0);
  await list.getByText(stream.peer.name).click();
  await room
    .getByText("Local conversation history", { exact: true })
    .waitFor({ timeout: 12000 })
    .catch((err) => {
      throw new Error(err.message + " Browser errors " + errors.join(", "));
    });
  assert.equal(translations.length, 0);
  assert.equal(await list.isVisible(), true);
  await page.setViewportSize({ width: 360, height: 800 });
  assert.equal(await list.isVisible(), false);
  await room.getByRole("link", { name: "Back to chats" }).click();
  await list.getByText(stream.peer.name).waitFor();
  assert.equal(await list.getByText("Another friend").count(), 0);
  await list.getByText(stream.peer.name).click();
  await room.getByText("Local conversation history", { exact: true }).waitFor();
  await t.test(
    "background menu selects messages or closes without hiding chat",
    async () => {
      const surface = room.getByRole("group", { name: "Chat background" });
      const menu = room.getByRole("menu", { name: "Chat actions" });
      await surface
        .getByText("Local conversation history", { exact: true })
        .click();
      assert.equal(await menu.count(), 0);
      await surface.click({ position: { x: 340, y: 100 } });
      await menu.waitFor();
      assert.equal(await menu.getByRole("menuitem").count(), 2);
      const bounds = await menu.boundingBox();
      assert.ok(bounds.x + bounds.width <= 360);
      await page.keyboard.press("Escape");
      await menu.waitFor({ state: "hidden" });
      await surface.press("Enter");
      await menu.getByRole("menuitem", { name: "Select messages" }).click();
      const toolbar = room.getByRole("group", { name: "Selected messages" });
      await toolbar.getByText("0 selected").waitFor();
      assert.ok((await toolbar.boundingBox()).y > 700);
      await room.getByRole("checkbox", { name: /Select Local/ }).click();
      await toolbar.getByText("1 selected").waitFor();
      await toolbar.getByRole("button", { name: "Cancel selection" }).click();
      await surface.click({ button: "right", position: { x: 20, y: 150 } });
      await menu.getByRole("menuitem", { name: "Close chat" }).click();
      await page.waitForURL("**/chat");
      assert.deepEqual(stream.history, []);
      await list.getByText(stream.peer.name).click();
      await surface
        .getByText("Local conversation history", { exact: true })
        .waitFor();
    },
  );
  await t.test("wallpaper presets, photo upload, persistence and reset", () =>
    verifyWallpaper(page, room),
  );
  const composer = page.locator("textarea.str-chat__message-textarea");
  await room.getByRole("button", { name: "Insert emoji" }).click();
  await room.getByRole("button", { name: "👍" }).click();
  await page.waitForFunction(
    () =>
      document.querySelector("textarea.str-chat__message-textarea").value ===
      "👍",
  );
  await composer.fill("");
  await page.setViewportSize({ width: 1440, height: 900 });
  async function translate() {
    await room.getByText("Local conversation history", { exact: true }).hover();
    await page
      .getByRole("button", { name: /open message actions menu/i })
      .click();
    await page.getByRole("menuitem", { name: /Translate message/ }).click();
  }
  await translate();
  await page.getByText(/Translation service is unavailable/).waitFor();
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await page.getByText("स्थानीय बातचीत", { exact: true }).waitFor();
  await page.getByRole("button", { name: /Hide translation/ }).click();
  await translate();
  await page.getByText("स्थानीय बातचीत", { exact: true }).waitFor();
  assert.deepEqual(
    translations,
    Array(2).fill({ text: "Local conversation history", target: "hi" }),
  );
  await page.getByRole("button", { name: /Hide translation/ }).click();
  await room.getByText("Local conversation history", { exact: true }).hover();
  await page.getByText("Online", { exact: true }).first().waitFor();
  stream.broadcast({
    type: "user.presence.changed",
    user: { ...stream.peer, online: false },
  });
  await page.getByText("Offline", { exact: true }).first().waitFor();
  await page
    .getByRole("button", { name: /open reaction selector/i })
    .first()
    .click({ timeout: 4000 });
  await page
    .getByRole("button", { name: /select reaction/i })
    .first()
    .click({ timeout: 4000 });
  await page.waitForFunction(
    () => document.querySelector(".str-chat__message-reactions") !== null,
    {},
    { timeout: 4000 },
  );
  assert.equal(stream.reactions.length, 1);
  await composer.click();
  await composer.pressSequentially("teh message", { delay: 40 });
  await page.getByRole("button", { name: "Grammar and writing tools" }).click();
  await composer.fill("This are a test. This are examples. I has teh book.");
  await page.getByRole("button", { name: "Check with LanguageTool" }).click();
  await page.getByRole("button", { name: /Review teh at/ }).click();
  await page.getByRole("button", { name: "Ignore suggestion" }).click();
  await page.getByRole("button", { name: "Fix all (2)" }).click();
  assert.equal(
    await composer.inputValue(),
    "This is a test. This are examples. I have teh book.",
  );
  await page.getByRole("button", { name: "These are", exact: true }).click();
  assert.equal(
    await composer.inputValue(),
    "This is a test. These are examples. I have teh book.",
  );
  assert.equal(stream.sent.length, 0);
  await composer.fill("teh message");
  await page.getByRole("button", { name: "Check with LanguageTool" }).click();
  await page.getByRole("button", { name: "Use revised draft" }).click();
  assert.equal(await composer.inputValue(), "the message");
  assert.equal(stream.sent.length, 0);
  await composer.press("Enter");
  await page.getByText("the message", { exact: true }).first().waitFor();
  assert.equal(stream.sent[0]?.text, "the message");
  await list.getByText("You: the message").waitFor();
  const contact = room.getByRole("button", { name: /Contact info for/ });
  const dialog = page.getByRole("dialog");
  const button = (name) => dialog.getByRole("button", { name, exact: true });
  await page.setViewportSize({ width: 360, height: 800 });
  await contact.click();
  await button("View profile photo full screen").click();
  await dialog.getByRole("img", { name: stream.peer.name }).waitFor();
  await page.keyboard.press("Escape");
  await button("Select messages").click();
  await room.getByRole("checkbox", { name: "Select the message" }).click();
  await room
    .getByRole("checkbox", { name: /Select Local conversation/ })
    .click();
  await room.getByRole("button", { name: "Delete", exact: true }).click();
  assert.equal(await button("Delete for everyone").count(), 0);
  await button("Cancel").click();
  await room.getByRole("button", { name: "Cancel selection" }).click();
  assert.deepEqual(stream.deletions, []);
  await page.setViewportSize({ width: 1440, height: 900 });

  await room.getByText("the message", { exact: true }).hover();
  await room
    .getByRole("button", { name: /open message actions menu/i })
    .last()
    .click();
  await page.getByRole("menuitem", { name: "Delete message" }).click();
  await button("Delete for everyone").click();
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(stream.deletions, [{ id: stream.sent[0].id, forMe: false }]);

  await composer.fill("Another message");
  await composer.press("Enter");
  await room.getByText("Another message", { exact: true }).waitFor();
  await room.getByText("Local conversation history", { exact: true }).hover();
  await room
    .getByRole("button", { name: /open message actions menu/i })
    .first()
    .click();
  await page.getByRole("menuitem", { name: "Select messages" }).click();
  await room.getByRole("checkbox", { name: "Select Another message" }).click();
  await room.getByRole("button", { name: "Delete", exact: true }).click();
  stream.failDeleteOnce.add(stream.sent[1].id);
  await button("Delete for me").click();
  await dialog.getByText(/1 of 2 deleted/).waitFor();
  await button("Delete for me").click();
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(stream.deletions.slice(1), [
    { id: stream.received.id, forMe: true },
    { id: stream.sent[1].id, forMe: true },
    { id: stream.sent[1].id, forMe: true },
  ]);
  await room
    .getByText("Local conversation history", { exact: true })
    .waitFor({ state: "hidden" });
  await contact.click();
  await button("Clear chat").click();
  await button("Clear chat").click();
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(
    stream.history.map((row) => row.action),
    ["hide", "show"],
  );
  assert.equal(stream.history[0].clear_history, true);

  const emptyChat = room.locator(".str-chat__empty-channel");
  await emptyChat.waitFor();
  assert.equal(
    await emptyChat.evaluate((el) => getComputedStyle(el).backgroundColor),
    "rgba(0, 0, 0, 0)",
  );
  const wallpaper = () =>
    room.evaluate((el) => getComputedStyle(el).background);
  const beforeMessage = await wallpaper();
  await composer.fill("First message after clearing");
  await composer.press("Enter");
  await room
    .getByText("First message after clearing", { exact: true })
    .waitFor();
  await emptyChat.waitFor({ state: "hidden" });
  assert.equal(await wallpaper(), beforeMessage);

  await contact.click();
  await button("Delete chat").click();
  await button("Delete chat").click();
  await page.waitForURL("**/chat");
  assert.equal(stream.history.at(-1).action, "hide");
  assert.equal(await list.getByText(stream.peer.name).count(), 0);
  await list.getByRole("button", { name: "New chat" }).click();
  await list.getByText(stream.peer.name).click();
  await contact.waitFor();
  let roomRequests = 0;
  await page.route("**/api/chat/conversations/test-b", (route) => {
    roomRequests++;
    assert.equal(route.request().postDataJSON().kind, "call");
    return route.fulfill({ status: 503, json: { message: "Fixture offline" } });
  });
  await page.getByRole("button", { name: "Start video call" }).click();
  await page.waitForURL("**/call/test-a-test-b");
  const retryCall = page.getByRole("button", { name: "Retry call" });
  await retryCall.waitFor();
  await page.getByText("Fixture offline", { exact: true }).waitFor();
  const firstAttempts = roomRequests;
  await retryCall.click();
  await retryCall.waitFor();
  assert.ok(roomRequests > firstAttempts);
  assert.equal(stream.sent.length, 4);
  assert.ok(stream.sent.at(-1).text.includes(url + "/call/test-a-test-b"));
  assert.deepEqual(errors, []);
});
