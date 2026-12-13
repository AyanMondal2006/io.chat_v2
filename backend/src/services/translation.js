const azureOrigin = "https://api.cognitive.microsofttranslator.com";
export const isLanguageCode = (value) =>
  typeof value === "string" &&
  value.length <= 35 &&
  /^[a-z]{2,3}(?:[-_][a-z0-9]{2,8})*$/i.test(value) &&
  value !== "auto";

function failure(message, status = 503) {
  return Object.assign(new Error(message), { status });
}
const unsupported = () => failure("This language pair is unavailable.", 422);
const unavailable = () =>
  failure("Translation is unavailable. Try again later.");

async function request(fetchImpl, url, body, headers = {}) {
  const response = await fetchImpl(url, {
    method: body ? "POST" : "GET",
    redirect: "error",
    signal: AbortSignal.timeout(7000),
    headers: body
      ? { "Content-Type": "application/json", ...headers }
      : headers,
    ...(body && { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    if (
      response.status === 400 &&
      url.startsWith(azureOrigin + "/translate?")
    ) {
      const details = await response.json().catch(() => null);
      if ([400019, 400023, 400035, 400036].includes(details?.error?.code))
        throw unsupported();
    }
    throw unavailable();
  }
  return response.json();
}

function libreProvider(url, key, fetchImpl) {
  const base = url.replace(/\/+$/, "");
  const post = (path, body) =>
    request(fetchImpl, base + path, { ...body, ...(key && { api_key: key }) });
  return {
    id: "libre:" + base,
    async languages() {
      const rows = await request(fetchImpl, base + "/languages");
      return rows
        .filter(
          (row) => isLanguageCode(row.code) && typeof row.name === "string",
        )
        .map((row) => ({
          code: row.code,
          name: row.name,
          targets: (row.targets || []).filter(isLanguageCode),
        }));
    },
    async translate(text, source, target, rows) {
      const detected =
        source === "auto"
          ? (await post("/detect", { q: text }))?.[0]?.language
          : source;
      if (!isLanguageCode(detected)) throw unavailable();
      if (detected === target)
        return { source: detected, translatedText: text };
      const from = rows.find((row) => row.code === detected);
      if (!from || (from.targets.length && !from.targets.includes(target)))
        throw unsupported();
      const result = await post("/translate", {
        q: text,
        source: detected,
        target,
        format: "text",
      });
      return { source: detected, translatedText: result.translatedText };
    },
  };
}

function azureProvider(env, fetchImpl) {
  return {
    id: "azure",
    async languages() {
      const data = await request(
        fetchImpl,
        azureOrigin + "/languages?api-version=3.0&scope=translation",
      );
      const entries = Object.entries(data.translation || {}).filter(
        ([code, row]) => isLanguageCode(code) && typeof row?.name === "string",
      );
      const targets = entries.map(([code]) => code);
      return entries.map(([code, row]) => ({ code, name: row.name, targets }));
    },
    async translate(text, source, target) {
      const params = new URLSearchParams({ "api-version": "3.0", to: target });
      if (source !== "auto") params.set("from", source);
      const headers = { "Ocp-Apim-Subscription-Key": env.AZURE_TRANSLATOR_KEY };
      if (env.AZURE_TRANSLATOR_REGION)
        headers["Ocp-Apim-Subscription-Region"] = env.AZURE_TRANSLATOR_REGION;
      const result = (
        await request(
          fetchImpl,
          azureOrigin + "/translate?" + params,
          [{ Text: text }],
          headers,
        )
      )?.[0];
      const detected =
        source === "auto" ? result?.detectedLanguage?.language : source;
      if (!isLanguageCode(detected)) throw unavailable();
      const match = result?.translations?.find(
        (item) => item.to?.toLowerCase() === target.toLowerCase(),
      );
      return { source: detected, translatedText: match?.text };
    },
  };
}

export function createTranslationService(env, fetchImpl = fetch) {
  const catalog = new Map();
  function providers() {
    const primary =
      env.TRANSLATION_PROVIDER?.trim().toLowerCase() ||
      (env.LIBRETRANSLATE_URL ? "libretranslate" : "azure");
    if (!["azure", "libretranslate"].includes(primary))
      throw failure("Unknown translation provider.");
    const list = [];
    if (primary === "azure" && env.AZURE_TRANSLATOR_KEY)
      list.push(azureProvider(env, fetchImpl));
    if (primary === "libretranslate" && env.LIBRETRANSLATE_URL)
      list.push(
        libreProvider(
          env.LIBRETRANSLATE_URL,
          env.LIBRETRANSLATE_API_KEY,
          fetchImpl,
        ),
      );
    if (env.TRANSLATION_FALLBACK_URL) {
      const backup = libreProvider(
        env.TRANSLATION_FALLBACK_URL,
        env.TRANSLATION_FALLBACK_KEY,
        fetchImpl,
      );
      if (!list.some((p) => p.id === backup.id)) list.push(backup);
    }
    if (!list.length) throw failure("Translation is not configured.");
    return list;
  }
  async function languages(provider) {
    let hit = catalog.get(provider.id);
    if (!hit || hit.until <= Date.now()) {
      const data = provider
        .languages()
        .then((rows) => {
          if (!rows.length) throw unavailable();
          return rows;
        })
        .catch((error) => {
          catalog.delete(provider.id);
          throw error;
        });
      hit = { data, until: Date.now() + 300000 };
      catalog.set(provider.id, hit);
    }
    return hit.data;
  }
  async function getCatalog() {
    const results = await Promise.allSettled(providers().map(languages));
    const merged = new Map();
    for (const result of results) {
      if (result.status !== "fulfilled") continue;
      for (const row of result.value) {
        const previous = merged.get(row.code);
        merged.set(
          row.code,
          previous
            ? {
                ...previous,
                targets: [...new Set([...previous.targets, ...row.targets])],
              }
            : row,
        );
      }
    }
    if (!merged.size) throw unavailable();
    return [...merged.values()];
  }
  async function translate(text, source, target) {
    let failed = false;
    for (const provider of providers()) {
      try {
        const rows = await languages(provider);
        if (
          !rows.some(
            (row) => row.code === target || row.targets.includes(target),
          )
        )
          continue;
        if (source !== "auto" && !rows.some((row) => row.code === source))
          continue;
        if (source === target)
          return { originalText: text, translatedText: text, source, target };
        const result = await provider.translate(text, source, target, rows);
        if (
          typeof result.translatedText !== "string" ||
          !result.translatedText.trim()
        )
          throw unavailable();
        return { originalText: text, target, ...result };
      } catch (error) {
        if (error.status !== 422) failed = true;
      }
    }
    throw failed ? unavailable() : unsupported();
  }
  return { getCatalog, translate };
}

export const { getCatalog, translate } = createTranslationService(process.env);
