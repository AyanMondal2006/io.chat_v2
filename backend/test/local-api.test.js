import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import sharp from "sharp";

async function listen(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return server.address().port;
}
test(
  "local Express, isolated MongoDB and simulated HTTP providers",
  {
    skip:
      !process.env.MONGOD_BINARY &&
      "Set MONGOD_BINARY to run database integration tests",
    timeout: 80000,
  },
  async (t) => {
    const dir = await mkdtemp(join(tmpdir(), "iochat-test-"));
    const reservation = createServer();
    const port = await listen(reservation);
    await new Promise((resolve) => reservation.close(resolve));
    const child = spawn(
      process.env.MONGOD_BINARY,
      ["--dbpath", dir, "--bind_ip", "127.0.0.1", "--port", String(port)],
      { stdio: "ignore", windowsHide: true },
    );
    const exited = once(child, "exit");
    t.after(async () => {
      await mongoose.disconnect();
      if (child.exitCode === null) child.kill();
      await exited;
      await rm(dir, { recursive: true, force: true, maxRetries: 3 });
    });
    const seen = [];
    const newsArticles = [];
    let unavailable = false;
    let modelAnswer = "A reviewed draft.";
    const prompts = [];
    let hostedUnavailable = false;
    const hostedRequests = [];
    const upstream = createServer(async (req, res) => {
      let raw = "";
      for await (const part of req) raw += part;
      const path = new URL(req.url, "http://localhost").pathname;
      if (path === "/v1/chat/completions")
        prompts.push(JSON.parse(raw).messages.at(-1).content);
      seen.push(path);
      res.setHeader("content-type", "application/json");
      if (unavailable) {
        res.statusCode = 429;
        res.end("{}");
        return;
      }
      if (
        path === "/users" ||
        path.includes("/channels/messaging/") ||
        path.includes("/video/call/default/")
      ) {
        hostedRequests.push({
          path,
          body: JSON.parse(raw || "{}"),
          authorization: req.headers.authorization,
          receivedAt: Math.floor(Date.now() / 1000),
        });
        const id = path.split("/")[3];
        const state = {
          channel: {
            id,
            cid: "messaging:" + id,
            type: "messaging",
            config: {},
          },
          messages: [],
          members: [],
          read: [],
          watchers: [],
          pinned_messages: [],
        };
        res.statusCode = hostedUnavailable ? 503 : 200;
        res.end(JSON.stringify(path.includes("/channels/") ? state : {}));
        return;
      }
      const data = {
        "/api/avatars/random": {
          success: true,
          avatar: { imageUrl: "https://example.invalid/avatar.png" },
        },
        "/languages": [
          { code: "en", name: "English", targets: ["fr"] },
          { code: "fr", name: "French", targets: ["en"] },
        ],
        "/detect": [{ language: "en", confidence: 99 }],
        "/translate": { translatedText: "Bonjour" },
        "/v2/check": {
          matches: [
            {
              offset: 0,
              length: 3,
              message: "Check spelling.",
              replacements: [{ value: "the" }],
            },
          ],
        },
        "/v1/chat/completions": {
          choices: [{ message: { role: "assistant", content: modelAnswer } }],
        },
        "/top-headlines": {
          totalArticles: newsArticles.length,
          articles: newsArticles,
        },
      }[path];
      res.statusCode = data ? 200 : 404;
      res.end(JSON.stringify(data || {}));
    });
    const provider = "http://127.0.0.1:" + (await listen(upstream));
    t.after(() => new Promise((resolve) => upstream.close(resolve)));
    Object.assign(process.env, {
      NODE_ENV: "test",
      MONGO_URI: "mongodb://127.0.0.1:" + port + "/iochat_test",
      JWT_SECRET_KEY: randomBytes(32).toString("hex"),
      LOCAL_ONLY_ACCOUNTS: "true",
      TRUST_PROXY_HOPS: "",
      CLIENT_URL: "http://localhost:5173",
      FRONTEND_URL: "",
      TRUSTED_ORIGINS: "",
      AVATAR_API_URL: provider,
      LANGUAGETOOL_URL: provider + "/v2/check",
      TRANSLATION_PROVIDER: "libretranslate",
      LIBRETRANSLATE_URL: provider,
      NEWS_AI_ENABLED: "false",
      NEWS_IMAGES_ENABLED: "true",
      TRANSLATION_FALLBACK_URL: "",
      AI_BASE_URL: provider + "/v1",
      AI_API_KEY: "local-test",
      AI_MODEL: "local-fixture",
      GNEWS_BASE_URL: provider,
      GNEWS_API_KEY: "local-test",
      NEWSDATA_API_KEY: "",
      NEWSAPI_KEY: "",
      STREAM_API_KEY: "",
      STREAM_API_SECRET: "",
    });
    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 15000,
    });
    const { app } = await import("../src/app.js");
    const server = createServer(app);
    const base = "http://127.0.0.1:" + (await listen(server)) + "/api";
    process.env.PUBLIC_API_ORIGIN = new URL(base).origin;
    t.after(() => new Promise((resolve) => server.close(resolve)));
    async function call(
      path,
      { method = "GET", body, token, status = 200, headers = {} } = {},
    ) {
      const res = await fetch(base + path, {
        method,
        headers: {
          "content-type": "application/json",
          ...(token && { authorization: "Bearer " + token }),
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const data = res.status === 204 ? {} : await res.json();
      assert.equal(
        res.status,
        status,
        path + " " + JSON.stringify(data.message),
      );
      return { data, headers: res.headers };
    }
    if (process.env.RUN_POSTMAN === "1")
      await t.test("local Postman contract collection", async () => {
        const run = spawn(
          "postman",
          [
            "collection",
            "run",
            "../postman/collections/io-chat",
            "--env-var",
            "baseUrl=" + base,
            "--no-report-events",
          ],
          { stdio: "inherit", windowsHide: true },
        );
        const [code] = await once(run, "exit");
        assert.equal(code, 0);
      });
    const alice = (
      await call("/auth/signup", {
        method: "POST",
        body: {
          email: "a@example.test",
          password: "test-only-123",
          fullName: "Alice",
        },
        status: 201,
      })
    ).data;
    const bob = (
      await call("/auth/signup", {
        method: "POST",
        body: {
          email: "b@example.test",
          password: "test-only-123",
          fullName: "Bob",
        },
        status: 201,
      })
    ).data;
    const token = alice.token;
    await t.test(
      "registration, login, session persistence, bounded public profiles and invalid sessions",
      async () => {
        assert.equal(alice.user.password, undefined);
        const login = await call("/auth/login", {
          method: "POST",
          body: { email: "a@example.test", password: "test-only-123" },
        });
        assert.match(login.headers.get("set-cookie"), /HttpOnly/i);
        assert.equal(
          (
            await call("/auth/me", {
              headers: {
                cookie: login.headers
                  .getSetCookie()
                  .map((s) => s.split(";")[0])
                  .join("; "),
              },
            })
          ).data.user._id,
          alice.user._id,
        );
        await call("/auth/me", { status: 401 });
        await call("/chat/token", {
          token: jwt.sign(
            { userId: alice.user._id },
            process.env.JWT_SECRET_KEY,
            { expiresIn: -1 },
          ),
          status: 401,
        });
        for (const account of [alice, bob])
          await call("/auth/onboarding", {
            method: "POST",
            token: account.token,
            body: {
              fullName: account.user.fullName,
              bio: "Hi",
              nativeLanguage: "English",
              learningLanguage: "French",
              location: "Local",
            },
          });
        const other = (await call("/users", { token })).data[0];
        assert.equal(other._id, bob.user._id);
        assert.equal(other.password, undefined);
        assert.equal(other.email, undefined);
        await call("/workspace/preferences", {
          method: "PATCH",
          token,
          headers: { origin: "https://unlisted.example" },
          body: { language: "fr" },
          status: 403,
        });
      },
    );
    await t.test(
      "friend requests, mutual acceptance and authorization",
      async () => {
        const invite = (
          await call("/users/friend-request/" + bob.user._id, {
            method: "POST",
            token,
            status: 201,
          })
        ).data;
        await call("/users/friend-request/" + invite._id + "/accept", {
          method: "PUT",
          token,
          status: 403,
        });
        const { default: FriendRequest } =
          await import("../src/models/FriendRequest.js");
        const missingUser = new mongoose.Types.ObjectId();
        await FriendRequest.create([
          { sender: missingUser, recipient: bob.user._id, status: "pending" },
          {
            sender: alice.user._id,
            recipient: missingUser,
            status: "accepted",
          },
        ]);
        const pending = (
          await call("/users/friend-requests", { token: bob.token })
        ).data;
        assert.deepEqual(
          pending.incomingReqs.map((request) => request.sender?._id),
          [alice.user._id],
        );
        await call("/users/friend-request/" + invite._id + "/accept", {
          method: "PUT",
          token: bob.token,
        });
        const connected = (await call("/users/friend-requests", { token }))
          .data;
        assert.deepEqual(
          connected.acceptedReqs.map((request) => request.recipient?._id),
          [bob.user._id],
        );
        assert.equal(
          (await call("/users/friends", { token })).data[0]._id,
          bob.user._id,
        );
        assert.equal(
          (await call("/users/friends", { token: bob.token })).data[0]._id,
          alice.user._id,
        );
      },
    );
    await t.test(
      "grammar, provider outage fallback, language pairs and opt-in AI",
      async () => {
        assert.equal(
          (
            await call("/chat/correct", {
              method: "POST",
              body: { text: "teh" },
              token,
            })
          ).data.correctedText,
          "the",
        );
        unavailable = true;
        assert.ok(
          (
            await call("/chat/correct", {
              method: "POST",
              body: { text: "teh" },
              token,
            })
          ).data.warning,
        );
        unavailable = false;
        await call("/chat/correct", {
          method: "POST",
          body: { text: "  " },
          token,
          status: 400,
        });
        assert.equal(
          (await call("/chat/languages", { token })).data.languages.length,
          2,
        );
        assert.equal(
          (
            await call("/chat/translate", {
              method: "POST",
              body: { text: "Hello", target: "fr" },
              token,
            })
          ).data.translatedText,
          "Bonjour",
        );
        await call("/chat/translate", {
          method: "POST",
          body: { text: "Hello", target: "ja" },
          token,
          status: 422,
        });
        const before = seen.length;
        await call("/ai", {
          method: "POST",
          body: { action: "replies", text: "Hello" },
          token,
          status: 403,
        });
        assert.equal(seen.length, before);
        assert.equal(
          (
            await call("/ai", {
              method: "POST",
              body: { action: "replies", text: "Hello", consent: true },
              token,
            })
          ).data.text,
          "A reviewed draft.",
        );
      },
    );
    await t.test(
      "assistant history is opt-in, scoped to one account and separate from AI previews",
      async () => {
        const path = "/ai/chats";
        const ask = {
          action: "assistant",
          text: "My first question",
          consent: true,
        };
        const params = { method: "POST", token, body: ask };
        assert.deepEqual((await call(path, { token })).data.items, []);
        const before = prompts.length;
        await call(path, {
          ...params,
          body: { ...ask, consent: false },
          status: 403,
        });
        const chat = (await call(path, params)).data;
        assert.equal(chat.title, ask.text);
        const url = path + "/" + chat._id;
        const next = {
          ...ask,
          chatId: chat._id,
          turnCount: 1,
          text: "Next question",
        };
        for (const method of ["GET", "DELETE", "PATCH"]) {
          await call(url, {
            token: bob.token,
            method,
            status: 404,
            body: method === "PATCH" ? { title: "Overwrite" } : undefined,
          });
        }
        await call(path, {
          ...params,
          token: bob.token,
          body: next,
          status: 404,
        });
        assert.deepEqual(
          (await call(path, { token: bob.token })).data.items,
          [],
        );
        assert.equal(prompts.length, before + 1);
        await call(path, { ...params, body: next });
        assert.equal(prompts.at(-1), next.text);
        await call(path, {
          ...params,
          body: { ...next, includeHistory: true },
          status: 409,
        });
        assert.equal(prompts.length, before + 2);
        await call(path, {
          ...params,
          body: {
            ...next,
            turnCount: 2,
            text: "Continue",
            includeHistory: true,
          },
        });
        assert.match(prompts.at(-1), /My first question/);
        assert.match(prompts.at(-1), /A reviewed draft/);
        const saved = (await call(url, { token })).data;
        assert.equal(saved.turns.length, 3);
        assert.equal(saved.turns[2].question, "Continue");
        await call(url, {
          token,
          method: "PATCH",
          body: { title: "Practice" },
        });
        const results = (await call(path + "?q=pract", { token })).data.items;
        assert.equal(results[0].title, "Practice");
        assert.equal(results[0].turns, undefined);
        const other = (await call(path, { ...params, token: bob.token })).data;
        await call(path + "/" + other._id, {
          token: bob.token,
          method: "DELETE",
          status: 204,
        });
        await call(path + "/" + other._id, { token: bob.token, status: 404 });
      },
    );
    await t.test(
      "news takeaways only return selected source sentences and require the news processing flag",
      async () => {
        const params = {
          method: "POST",
          token,
          body: {
            consent: true,
            action: "takeaways",
            text: "Fixture title\nFirst source sentence. Second source sentence.",
          },
        };
        await call("/ai", { ...params, status: 503 });
        process.env.NEWS_AI_ENABLED = "true";
        try {
          modelAnswer = "[2,1]";
          assert.equal(
            (await call("/ai", params)).data.text,
            "First source sentence.\nSecond source sentence.",
          );
          modelAnswer = "[9]";
          await call("/ai", { ...params, status: 503 });
        } finally {
          modelAnswer = "A reviewed draft.";
          process.env.NEWS_AI_ENABLED = "false";
        }
      },
    );
    await t.test(
      "owner-scoped workspace, idempotent saves, news caching, private preferences",
      async () => {
        const body = {
          kind: "task",
          text: "Review the draft",
          reference: "message-1",
        };
        const item = (
          await call("/workspace/entries", { method: "POST", token, body })
        ).data;
        assert.equal(
          (await call("/workspace/entries", { method: "POST", token, body }))
            .data._id,
          item._id,
        );
        await call("/workspace/entries/" + item._id, {
          method: "PATCH",
          token: bob.token,
          body: { done: true },
          status: 404,
        });
        await call("/workspace/entries/" + item._id, {
          method: "PATCH",
          token,
          body: { done: true },
        });
        assert.equal(
          (await call("/workspace/entries?q=Review", { token })).data.items[0]
            .done,
          true,
        );
        assert.equal(
          (await call("/workspace/entries", { token: bob.token })).data.items
            .length,
          0,
        );
        await call("/workspace/preferences", {
          method: "PATCH",
          token,
          body: { interests: ["science"], language: "fr" },
        });
        assert.equal((await call("/news", { token })).data.articles.length, 0);
        await call("/news", { token });
        assert.equal(seen.filter((p) => p === "/top-headlines").length, 1);
        newsArticles.push({
          title: "New headline",
          url: "https://example.org/story",
          source: { name: "Publisher" },
          image: "https://example.org/photo.jpg",
          publishedAt: new Date().toISOString(),
        });
        const fresh = await call("/news?fresh=1", { token });
        assert.equal(fresh.data.articles[0].image, newsArticles[0].image);
        assert.equal(fresh.data.totalPages, 1);
        assert.equal(fresh.data.hasMore, false);
        await call("/news?fresh=invalid", { token, status: 400 });
        assert.deepEqual((await call("/news", { token })).data, fresh.data);
        assert.equal(seen.filter((p) => p === "/top-headlines").length, 2);
      },
    );
    await t.test(
      "discovery filters, privacy settings and member-only room provisioning",
      async () => {
        const profiles = (await call("/users/discover?q=Bob", { token })).data;
        assert.equal(profiles.items.length, 0); // already friends
        const carol = (
          await call("/auth/signup", {
            method: "POST",
            body: {
              email: "c@example.test",
              password: "test-only-123",
              fullName: "Carol",
            },
            status: 201,
          })
        ).data;
        await call("/auth/onboarding", {
          method: "POST",
          token: carol.token,
          body: {
            fullName: "Carol",
            bio: "Hi",
            nativeLanguage: "French",
            learningLanguage: "English",
            location: "Local",
          },
        });
        assert.equal(
          (await call("/users/discover?q=Carol", { token })).data.items[0]
            .score,
          8,
        );
        await call("/account/profile", {
          method: "PATCH",
          token: carol.token,
          body: { username: "carol_local" },
        });
        const byHandle = (
          await call("/users/discover?q=%40Carol_Local", { token })
        ).data.items;
        assert.equal(byHandle.length, 1);
        assert.equal(byHandle[0].username, "carol_local");
        await call("/workspace/preferences", {
          method: "PATCH",
          token: carol.token,
          body: { discoverable: false },
        });
        assert.equal(
          (await call("/users/discover?q=Carol", { token })).data.items.length,
          0,
        );
        assert.equal(
          (await call("/users/discover?q=%40carol_local", { token })).data.items
            .length,
          0,
        );
        await call("/chat/conversations/" + carol.user._id, {
          method: "POST",
          body: { kind: "chat" },
          token,
          status: 403,
        });
        Object.assign(process.env, {
          STREAM_API_KEY: "local-key",
          STREAM_API_SECRET: "local-fixture-secret",
          STREAM_CHAT_BASE_URL: provider,
          STREAM_VIDEO_BASE_URL: provider,
        });
        try {
          const editCarol = (fullName) =>
            call("/account/profile", {
              method: "PATCH",
              token: carol.token,
              body: { fullName },
            });
          await editCarol("Carol L");
          assert.ok(
            hostedRequests.some(
              ({ path, body }) =>
                path === "/users" &&
                body.users?.[carol.user._id]?.name === "Carol L",
            ),
          );
          const credentials = (await call("/chat/token", { token })).data;
          assert.deepEqual(Object.keys(credentials).sort(), [
            "apiKey",
            "token",
          ]);
          assert.equal(credentials.apiKey, "local-key");
          assert.equal(
            jwt.verify(credentials.token, process.env.STREAM_API_SECRET, {
              algorithms: ["HS256"],
            }).user_id,
            alice.user._id,
          );
          const openChat = () =>
            call("/chat/conversations/" + bob.user._id, {
              method: "POST",
              token,
              body: { kind: "chat" },
            });
          hostedUnavailable = true;
          await call("/chat/conversations/" + bob.user._id, {
            method: "POST",
            token,
            body: { kind: "chat" },
            status: 503,
          });
          hostedUnavailable = false;
          const beforeChat = hostedRequests.length;
          await Promise.all([openChat(), openChat()]);
          assert.equal(hostedRequests.length - beforeChat, 2);
          assert.equal(hostedRequests[beforeChat].path, "/users");
          assert.match(
            hostedRequests[beforeChat + 1].path,
            /channels\/messaging/,
          );
          await call("/chat/conversations/" + alice.user._id, {
            method: "POST",
            token: bob.token,
            body: { kind: "chat" },
          });
          assert.equal(hostedRequests.length - beforeChat, 2);
          for (const kind of ["chat", "call"]) {
            const room = await call("/chat/conversations/" + bob.user._id, {
              method: "POST",
              token,
              body: { kind },
            });
            assert.equal(
              room.data.id,
              [alice.user._id, bob.user._id].sort().join("-"),
            );
          }
          const provisioned = hostedRequests.find((r) =>
            r.path.includes("/video/call/"),
          );
          // Stream rejects tokens issued in the future, even by a few seconds.
          const providerTime = provisioned.receivedAt - 5;
          const claims = jwt.verify(
            provisioned.authorization,
            process.env.STREAM_API_SECRET,
            { algorithms: ["HS256"], clockTimestamp: providerTime },
          );
          assert.equal(claims.server, true);
          assert.ok(claims.iat <= providerTime);
          assert.equal(claims.exp - claims.iat, 120);
          assert.deepEqual(
            provisioned.body.data.members.map((m) => m.user_id).sort(),
            [alice.user._id, bob.user._id].sort(),
          );
          hostedUnavailable = true;
          const offline = (await editCarol("Carol Lee")).data;
          assert.equal(offline.user.fullName, "Carol Lee");
          assert.ok(offline.warning);
          const failedRoom = await call("/chat/conversations/" + bob.user._id, {
            method: "POST",
            token,
            body: { kind: "call" },
            status: 503,
          });
          assert.match(failedRoom.data.message, /prepare the video call/);
        } finally {
          hostedUnavailable = false;
          process.env.STREAM_API_KEY = "";
          process.env.STREAM_API_SECRET = "";
        }
      },
    );
    await t.test(
      "private community membership, comments, reactions, reports and owner moderation",
      async () => {
        const group = (
          await call("/communities", {
            method: "POST",
            token,
            body: { name: "Language exchange", visibility: "private" },
            status: 201,
          })
        ).data;
        const base = "/communities/" + group._id;
        await call(base + "/posts", { token: bob.token, status: 404 });
        assert.equal(
          (await call(base + "/join", { method: "POST", token: bob.token }))
            .data.joined,
          false,
        );
        await call(base + "/approve", {
          method: "POST",
          token,
          body: { userId: bob.user._id },
        });
        await call(base + "/channels", {
          method: "POST",
          token,
          body: { name: "practice" },
        });
        const post = (
          await call(base + "/posts", {
            method: "POST",
            token,
            body: {
              channel: "practice",
              text: "Local discussion",
              announcement: true,
            },
            status: 201,
          })
        ).data;
        await call(base + "/posts", {
          method: "POST",
          token: bob.token,
          body: { channel: "practice", parent: post._id, text: "A comment" },
          status: 201,
        });
        await call(base + "/posts/" + post._id, {
          method: "PATCH",
          token: bob.token,
          body: { action: "like" },
        });
        await call(base + "/posts/" + post._id, {
          method: "PATCH",
          token: bob.token,
          body: { action: "report", reason: "Review requested" },
        });
        const row = (await call(base + "/posts?channel=practice", { token }))
          .data.items[0];
        assert.equal(row.reactions, 1);
        assert.equal(row.reports.length, 1);
        await call(base + "/posts/" + post._id, {
          method: "PATCH",
          token,
          body: { action: "hide" },
        });
        assert.equal(
          (await call(base + "/posts?channel=practice", { token: bob.token }))
            .data.items.length,
          0,
        );
      },
    );
    await t.test(
      "friend block, chat and call membership boundaries, reporting and privacy",
      async () => {
        await call("/users/" + bob.user._id + "/block", {
          method: "POST",
          token,
          body: { blocked: true },
        });
        await call("/chat/conversations/" + alice.user._id, {
          method: "POST",
          token: bob.token,
          body: { kind: "call" },
          status: 403,
        });
        await call("/chat/conversations/" + bob.user._id, {
          method: "POST",
          token,
          body: { kind: "chat" },
          status: 403,
        });
        assert.equal(
          (await call("/users/friends", { token: bob.token })).data.length,
          0,
        );
        await call("/users/" + bob.user._id + "/report", {
          method: "POST",
          token,
          body: { reason: "Local moderation regression" },
          status: 201,
        });
        await call("/users/" + bob.user._id + "/block", {
          method: "POST",
          token,
          body: { blocked: false },
        });
        assert.equal((await call("/users/friends", { token })).data.length, 1);
      },
    );
    await t.test(
      "refresh, logout and replay of a revoked session",
      async () => {
        const login = await call("/auth/login", {
          method: "POST",
          body: { email: "a@example.test", password: "test-only-123" },
        });
        const cookie = login.headers
          .getSetCookie()
          .map((s) => s.split(";")[0])
          .join("; ");
        const refresh = await call("/auth/refresh", {
          method: "POST",
          headers: { cookie },
        });
        await call("/auth/me", { token: refresh.data.token });
        await call("/auth/logout", { method: "POST", headers: { cookie } });
        await call("/auth/me", { token: refresh.data.token, status: 401 });
        await call("/auth/refresh", {
          method: "POST",
          headers: { cookie },
          status: 401,
        });
      },
    );
    await t.test(
      "edit a legacy profile, preserve other accounts, and replace or remove a validated picture",
      async () => {
        const patch = (body, session = token, status = 200) =>
          call("/account/profile", {
            method: "PATCH",
            token: session,
            body,
            status,
          });
        const png = await sharp({
          create: { width: 12, height: 8, channels: 4, background: "#4774cc" },
        })
          .png()
          .toBuffer();
        const photo = "data:image/png;base64," + png.toString("base64");
        const before = (await call("/auth/me", { token })).data.user;
        assert.equal(before.username, undefined);
        await patch({ fullName: "Not authenticated" }, null, 401);
        await patch({ _id: bob.user._id, bio: "Other user" }, token, 400);
        await patch({ username: "a b" }, token, 400);
        await patch({ fullName: " " }, token, 400);
        await patch(
          { photo: "data:image/png;base64,AAAA", bio: "Invalid" },
          token,
          400,
        );
        const { user } = (
          await patch({
            fullName: "  Alice Smith  ",
            username: "Alice_S",
            bio: "  Hello!  ",
            photo,
          })
        ).data;
        assert.equal(user.fullName, "Alice Smith");
        assert.equal(user.username, "alice_s");
        assert.equal(user.bio, "Hello!");
        assert.equal(user.avatarImage, undefined);
        assert.equal(user.avatarVersion, undefined);
        assert.equal(user.password, undefined);
        assert.deepEqual(user.friends, before.friends);
        const picture = await fetch(user.profilePic);
        assert.equal(picture.status, 200);
        assert.equal(picture.headers.get("content-type"), "image/jpeg");
        const meta = await sharp(
          Buffer.from(await picture.arrayBuffer()),
        ).metadata();
        assert.deepEqual(
          [meta.width, meta.height, meta.format],
          [256, 256, "jpeg"],
        );
        await patch(
          { username: "ALICE_S", bio: "Should not be saved" },
          bob.token,
          409,
        );
        const other = (await call("/auth/me", { token: bob.token })).data.user;
        assert.equal(other.username, undefined);
        assert.notEqual(other.bio, "Should not be saved");
        assert.equal(
          (await call("/auth/me", { token })).data.user.profilePic,
          user.profilePic,
        );
        assert.equal(
          (await patch({ bio: "" })).data.user.profilePic,
          user.profilePic,
        );
        const newer = (await patch({ photo })).data.user;
        assert.notEqual(newer.profilePic, user.profilePic);
        assert.equal((await fetch(user.profilePic)).status, 404);
        assert.equal((await fetch(newer.profilePic)).status, 200);
        const cleared = (await patch({ photo: null, username: "" })).data.user;
        assert.equal(cleared.username, undefined);
        assert.equal(cleared.profilePic, "");
        assert.equal(cleared.fullName, "Alice Smith");
        assert.equal((await fetch(newer.profilePic)).status, 404);
        await patch({ username: "alice_s" }, bob.token);
      },
    );
    await t.test("private learning metrics and streamed export", async () => {
      await call("/workspace/entries", {
        method: "POST",
        token,
        body: {
          kind: "grammar",
          text: "Local correction",
          categories: ["Agreement"],
        },
        status: 201,
      });
      const report = (await call("/workspace/learning-progress", { token }))
        .data;
      assert.equal(report.counts.grammar.week, 1);
      assert.equal(report.mistakes[0]._id, "Agreement");
      const response = await fetch(base + "/account/export", {
        headers: { authorization: "Bearer " + token },
      });
      assert.equal(response.status, 200);
      const rows = (await response.text())
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line));
      assert.equal(rows[0].value.password, undefined);
      assert.equal(rows[0].value._id, alice.user._id);
      assert.ok(rows.some((row) => row.type === "workspace"));
      assert.ok(
        rows.some(
          (row) =>
            row.type === "assistant-chat" && row.value.title === "Practice",
        ),
      );
    });
    await t.test(
      "local-only account closure, cleanup and community succession",
      async () => {
        await call("/account", {
          method: "DELETE",
          token,
          body: { password: "test-only-123", confirm: "DELETE" },
          status: 202,
        });
        await call("/auth/me", { token, status: 401 });
        const { runDeletionBatch } = await import("../src/lib/deletions.js");
        await runDeletionBatch();
        const { default: AssistantChat } =
          await import("../src/models/AssistantChat.js");
        assert.equal(
          await AssistantChat.exists({ owner: alice.user._id }),
          null,
        );
        const { default: User } = await import("../src/models/User.js");
        assert.equal(await User.exists({ _id: alice.user._id }), null);
        assert.equal(
          (await call("/users/friends", { token: bob.token })).data.length,
          0,
        );
        const groups = (await call("/communities", { token: bob.token })).data
          .items;
        assert.equal(groups[0].owner, true);
      },
    );
    if (process.env.RUN_PROFILE_BROWSER === "1")
      await t.test(
        "Chrome edits a profile through Express and displays its saved MongoDB thumbnail after reload",
        async () => {
          const { verifyStoredProfile } =
            await import("../../frontend/test/profile-flow.mjs");
          const photo = await sharp({
            create: {
              width: 80,
              height: 60,
              channels: 3,
              background: "#d9733c",
            },
          })
            .png()
            .toBuffer();
          await verifyStoredProfile({
            apiUrl: base,
            email: "b@example.test",
            password: "test-only-123",
            photo,
          });
        },
      );
  },
);
