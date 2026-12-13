import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import test from "node:test";
import { createTranslationService } from "../src/services/translation.js";

async function fixture(t, env = {}) {
  const calls = [];
  const state = { fail: 0, malformed: false };
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    let input = "";
    for await (const chunk of req) input += chunk;
    const body = input && JSON.parse(input);
    calls.push({ url, body, headers: req.headers, method: req.method });
    let result;
    if (url.pathname === "/azure/languages")
      result = {
        translation: {
          en: { name: "English" },
          hi: { name: "Hindi" },
          "zh-Hans": { name: "Chinese (Simplified)" },
        },
      };
    else if (url.pathname === "/azure/translate") {
      res.statusCode = state.fail || 200;
      result =
        state.fail === 400
          ? { error: { code: 400019 } }
          : [
              {
                detectedLanguage: { language: "en" },
                translations: [
                  {
                    to: url.searchParams.get("to"),
                    text: state.malformed ? "" : "नमस्ते",
                  },
                ],
              },
            ];
    } else if (url.pathname === "/backup/languages")
      result = [
        { code: "en", name: "English", targets: ["hi"] },
        { code: "hi", name: "Hindi", targets: ["en"] },
      ];
    else if (url.pathname === "/backup/detect") result = [{ language: "en" }];
    else if (url.pathname === "/backup/translate")
      result = { translatedText: "नमस्कार" };
    else res.statusCode = 404;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(result ?? {}));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = "http://127.0.0.1:" + server.address().port;
  const config = {
    TRANSLATION_PROVIDER: "azure",
    AZURE_TRANSLATOR_KEY: "fixture-key",
    ...env,
  };
  if (config.TRANSLATION_FALLBACK_URL)
    config.TRANSLATION_FALLBACK_URL = base + "/backup";
  const service = createTranslationService(config, (url, init) => {
    const endpoint = new URL(url);
    if (endpoint.origin === "https://api.cognitive.microsofttranslator.com")
      return fetch(base + "/azure" + endpoint.pathname + endpoint.search, init);
    assert.equal(endpoint.origin, base);
    return fetch(url, init);
  });
  return { service, calls, state };
}

test("Azure discovers language tags, caches metadata and detects the source in the translation request", async (t) => {
  const { service, calls } = await fixture(t, {
    AZURE_TRANSLATOR_REGION: "centralindia",
  });
  const rows = await service.getCatalog();
  assert.deepEqual(rows.find((row) => row.code === "hi").targets, [
    "en",
    "hi",
    "zh-Hans",
  ]);
  const result = await service.translate("Hello", "auto", "hi");
  assert.deepEqual(result, {
    originalText: "Hello",
    source: "en",
    target: "hi",
    translatedText: "नमस्ते",
  });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url.searchParams.get("scope"), "translation");
  assert.equal(calls[0].headers["ocp-apim-subscription-key"], undefined);
  const request = calls[1];
  assert.equal(request.method, "POST");
  assert.equal(request.url.searchParams.get("api-version"), "3.0");
  assert.equal(request.url.searchParams.has("from"), false);
  assert.equal(request.url.searchParams.get("to"), "hi");
  assert.equal(request.headers["ocp-apim-subscription-key"], "fixture-key");
  assert.equal(request.headers["ocp-apim-subscription-region"], "centralindia");
  assert.deepEqual(request.body, [{ Text: "Hello" }]);
});

test("Azure supports explicit languages and avoids provider text requests for unsupported or identical pairs", async (t) => {
  const { service, calls } = await fixture(t);
  await service.translate("Hello", "en", "zh-Hans");
  assert.equal(calls[1].url.searchParams.get("from"), "en");
  assert.equal(calls[1].headers["ocp-apim-subscription-region"], undefined);
  assert.equal(
    (await service.translate("Hello", "en", "en")).translatedText,
    "Hello",
  );
  await assert.rejects(service.translate("Hello", "en", "xx"), { status: 422 });
  assert.equal(calls.length, 2);
});

test("Azure configuration and upstream failures remain recoverable without implicit disclosure to LibreTranslate", async (t) => {
  const { service, calls, state } = await fixture(t, {
    LIBRETRANSLATE_URL: "https://unused.invalid",
  });
  state.fail = 400;
  await assert.rejects(service.translate("Hello", "auto", "hi"), {
    status: 422,
  });
  state.fail = 429;
  await assert.rejects(service.translate("Hello", "auto", "hi"), {
    status: 503,
  });
  state.fail = 0;
  state.malformed = true;
  await assert.rejects(service.translate("Hello", "auto", "hi"), {
    status: 503,
  });
  assert.ok(calls.every((call) => call.url.pathname.startsWith("/azure/")));
  const unconfigured = createTranslationService({
    TRANSLATION_PROVIDER: "azure",
    LIBRETRANSLATE_URL: "https://unused.invalid",
  });
  await assert.rejects(unconfigured.getCatalog(), { status: 503 });
});

test("a separately configured fallback can handle outages without receiving Azure credentials", async (t) => {
  const { service, calls, state } = await fixture(t, {
    TRANSLATION_FALLBACK_URL: "configured",
    TRANSLATION_FALLBACK_KEY: "backup-key",
  });
  state.fail = 503;
  const result = await service.translate("Hello", "auto", "hi");
  assert.equal(result.translatedText, "नमस्कार");
  const backupCall = calls.find(
    (call) => call.url.pathname === "/backup/translate",
  );
  assert.equal(backupCall.headers["ocp-apim-subscription-key"], undefined);
  assert.equal(backupCall.body.api_key, "backup-key");
});
