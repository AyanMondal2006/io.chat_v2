# Run io.chat locally

Use Node 24 LTS and npm. Start a dedicated MongoDB instance, or configure an isolated Atlas database. Keep production data and credentials separate from development. Each package has its own lockfile.

```sh
npm ci --prefix backend
npm ci --prefix frontend
```

Copy backend/.env.example to backend/.env and frontend/.env.example to frontend/.env if the destination files do not already exist. Fill in the database URI and a random JWT secret of at least 32 bytes. Use matching Stream public keys on both sides and put the secret only in the backend file. Start each process from its package directory so dotenv and Vite read the intended files.

```sh
npm --prefix backend run dev
```

In a second terminal run the frontend.

```sh
npm --prefix frontend run dev
```

Open http://localhost:5173. The API uses http://localhost:5001/api. The server starts listening after MongoDB connects. A configuration failure exits with a diagnostic. Local registration, social features and basic writing checks can run without Stream. A failed Stream request yields a retryable communication error.

## Optional services

- Set LANGUAGETOOL_URL to a full self-hosted or enterprise check endpoint for automatic suggestions. Basic rules run in-process by default. A one-time user-initiated LanguageTool check can use its public API.
- For Microsoft Azure Translator, set the following entries in `backend/.env`, restart the API, and open Settings → Translation language. Use the key and region from your Azure Translator resource. A global single-service resource can leave the region empty. The client discovers languages from the backend. [Microsoft authentication guide](https://learn.microsoft.com/en-us/azure/ai-services/translator/text-translation/reference/authentication)

  ```dotenv
  TRANSLATION_PROVIDER=azure
  AZURE_TRANSLATOR_KEY=
  AZURE_TRANSLATOR_REGION=
  ```

- Existing installations that only set `LIBRETRANSLATE_URL` keep using that instance. To explicitly choose it, use `TRANSLATION_PROVIDER=libretranslate`. Selecting Azure leaves the old primary URL unused. To authorize failover to a Libre-compatible instance, set `TRANSLATION_FALLBACK_URL` and its optional `TRANSLATION_FALLBACK_KEY`. A failed request can send its text to that backup. Leave those two settings blank for Azure-only processing.
- Set the optional frontend variables `VITE_TERMS_URL` and `VITE_PRIVACY_URL` to your published account policies. Rebuild the frontend after changing public variables.
- Set AI_BASE_URL, AI_MODEL and AI_API_KEY for a compatible Chat Completions provider. A local server without authentication may leave the key blank. A user must approve sharing text before generation.
  For [Groq](https://console.groq.com/docs/openai), set `AI_BASE_URL=https://api.groq.com/openai/v1`, `AI_MODEL=openai/gpt-oss-20b` and your Groq key in `AI_API_KEY` in `backend/.env`. The SDK appends `/chat/completions` to the base URL. Restart the backend after editing the file.
- Set GNEWS_API_KEY for the news feed. Use plan-appropriate credentials. Article publication time and cache fetch time have different meanings.
- Enable experimental call captions only in a staging build with the Stream send-data capability and compatible local speech recognition. Test mutual consent, revocation, reconnection and language support.
- Browser preferences are in Settings. Followed news topics, saved content and learning history belong to the signed-in account.

## Verify

To exercise the profile editor against the local Express API and a disposable MongoDB, install both packages, set `MONGOD_BINARY` to the mongod executable, and set `RUN_PROFILE_BROWSER=1` before running the backend tests. This check uses installed Chrome. It saves all four profile fields, reloads the browser and decodes the saved sidebar picture.

```sh
npm --prefix frontend run lint
npm --prefix frontend run build
npm --prefix frontend test
npm --prefix backend test
```

The browser suite uses Playwright Core and installed Chrome by default. Set TEST_BROWSER to msedge, webkit or firefox to exercise another installed browser. For the latter two install the Playwright browsers matching the locked version (`npx playwright-core install firefox webkit` from frontend). The database integration tests use MONGOD_BINARY pointing to a local mongod executable. They create a temporary database on loopback and dispose of it on exit. Without that variable, Node reports the integration suite as skipped. Set RUN_POSTMAN=1 to include the saved collection when the Postman CLI is installed. Translation, news, AI and Stream traffic are simulated during automated tests.
