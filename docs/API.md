# io.chat HTTP API

Paths are relative to `/api`. The auth, users and chat routers also retain the original root aliases. Requests use JSON. Authentication accepts the access cookie or a bearer token. Cookies require credentialed requests from an allowed origin. Standard error responses contain a `message` field. Inputs use MongoDB IDs unless a Stream ID is specified.

## Sessions and people

| Method and path | Request | Result |
|---|---|---|
| POST /auth/signup | email, password, fullName | 201 with user and access token, access and refresh cookies |
| POST /auth/login | email, password | 200 with user and token |
| POST /auth/refresh | refresh cookie | renewed access token |
| POST /auth/logout | current session | revoked session and expired cookies |
| GET /auth/me | session | user envelope |
| GET /auth/random-avatar | public | avatarUrl |
| POST /auth/onboarding | fullName, nativeLanguage, learningLanguage, bio, location, optional profilePic | onboarded user |
| GET /users or /users/friends | session | recommendations or friends |
| GET /users/discover | optional q, native, learning, before | ranked items and next cursor |
| POST /users/friend-request/:id | recipient ID | 201 invitation |
| PUT /users/friend-request/:id/accept | invitation ID | confirmation for recipient |
| GET /users/friend-requests | session | incomingReqs with sender profiles and acceptedReqs with recipient profiles. Requests whose corresponding profile is missing are omitted. |
| GET /users/outgoing-friend-requests | session | outgoing pending requests |
| POST /users/:id/block | blocked boolean | current block setting |
| POST /users/:id/report | reason up to 500 characters | 201 report receipt |
| GET /account/export | session | downloadable application/x-ndjson with one typed record per line |
| PATCH /account/profile | session and one or more of fullName, username, bio, photo | saved user envelope, or 409 if the username is taken |
| GET /avatars/:id/:version | public picture URL returned in profilePic | 256 × 256 JPEG or 404 after replacement or removal |
| POST or GET /account/stream-export | session | request a hosted export or poll its status |
| DELETE /account | password, confirm set to DELETE | 202 after closing access and queuing removal |

Profile edits update only the supplied fields. Display names accept 1–120 characters and bios accept up to 1,000. Usernames accept 3–30 ASCII letters, digits or underscores and are stored in lowercase. Send an empty username or bio to clear it. Discovery supports an exact `@username` query and respects discovery preferences.

Send a JPEG, PNG or WebP data URL in `photo` (up to 5 MiB and 48 megapixels), or send `null` to remove the current picture. The API checks and re-encodes the file before saving the thumbnail. Anyone with its URL can view it. Replacement, removal or account closure makes the old hosted URL return 404. Invalid fields return 400. A 409 leaves the entire profile edit unsaved. A 200 may include a `warning` if the profile was saved while Stream was unavailable.

## Conversations and language services

| Method and path | Request | Result |
|---|---|---|
| GET /chat/token | session | token for the signed-in Stream identity |
| POST /chat/conversations/:peer | kind set to chat or call | id of a two-person room after mutual-friend and block checks |
| GET /chat/unread | session | channels with id and unread count |
| POST /chat/correct | text, optional mode set to manual or auto | originalText, correctedText, issues, provider and optional fallback warning |
| GET /chat/languages | session | languages with code, name and targets from configured providers |
| POST /chat/translate | text up to 5,000 characters, optional source and target | originalText, translatedText, source and target |
| POST /chat/voice-transcript | own Stream messageId, consent set to true | transcript text when enabled |
| POST /ai | consent set to true, action, text up to 12,000 characters | generated text for preview |
| GET /ai/chats | optional title search q and pagination offset | up to 30 chat titles and IDs ordered by last update, plus next offset |
| GET /ai/chats/:id | session | title and saved question and answer pairs |
| POST /ai/chats | consent set to true, action, text, optional includeHistory, chatId and turnCount | the saved chat after a successful answer |
| PATCH /ai/chats/:id | title up to 100 characters | updated title and timestamp |
| DELETE /ai/chats/:id | session | 204 after removing the chat |

Saved assistant chats belong to the signed-in account and appear in account exports. Omit chatId for a new chat. To continue one, send its ID and the number of loaded turns as turnCount. Reload on 409 if another request changed the conversation. Each chat supports 100 exchanges. Actions are assistant, practice, clarity and summary. Only includeHistory set to true shares up to four previous exchanges with the provider, within the 12,000-character input limit. Standalone POST /ai previews stay out of history.

Correction offsets and lengths refer to the submitted UTF-16 string. Clients must apply suggestions only to that same draft. The model actions include assistant, grammar, clarity, professional, friendly, polite, concise, expand, simplify, alternatives, replies, summary, practice and exercise. The news takeaways action requires NEWS_AI_ENABLED, a submitted excerpt and consent. The server returns up to three complete sentences selected from the excerpt, in their original order. Invalid model selections return 503. The user's own send action submits the final chat message through Stream.

### Translating a message

Send a signed-in POST request to `/api/chat/translate`. The following example requests Hindi. Omitting source selects automatic detection. Omitting target selects Hindi for legacy clients.

```json
{"text":"Hello","source":"auto","target":"hi"}
```

Use the exact language tags from `GET /api/chat/languages`, including script tags such as `zh-Hans` when advertised. An explicit unsupported pair returns 422, malformed input returns 400 and an unavailable or unconfigured provider returns 503. Translation and grammar share a per-user allowance of 40 requests per minute. A local 429 response includes Retry-After in seconds. Upstream quota and transport failures return a retryable 503. Azure authenticates on the server, sends the text once for translation with source detection and retains its credentials when a different backup service is used. [Provider setup](../LOCAL_SETUP_GUIDE.md)

## News, workspace and communities

| Method and path | Request | Result |
|---|---|---|
| GET /news | category, two-letter country, optional q, page 1–100 | articles, fetchedAt, page, hasMore and provider flags |
| POST /news/briefing | consent and up to ten supplied headlines | indices into the supplied list |
| PATCH /workspace/preferences | selected supported preference fields | updated user |
| GET /workspace/entries | optional kind, q and before | owner-scoped items, next cursor |
| POST /workspace/entries | kind and text, optional reference, url, dueAt and categories | saved entry. Specifying a reference deduplicates repeated saves of the same kind for an owner |
| PATCH /workspace/entries/:id | done boolean | updated task |
| DELETE /workspace/entries/:id | owner session | 204 |
| GET /workspace/due or /workspace/learning-progress | owner session | due items or private learning metrics |
| GET /communities | optional q and before | discoverable groups and next cursor |
| POST /communities | name, description, visibility public or private | 201 community |
| POST /communities/:id/join | session | joined flag or private membership request |
| GET /communities/:id | membership | group and channel details |
| POST /communities/:id/approve or /communities/:id/channels | owner, userId or channel name respectively | membership approval or updated channels |
| GET /communities/:id/posts | channel, optional parent and before | paginated posts or comments |
| POST /communities/:id/posts | text, channel, optional parent, optional owner announcement | 201 and post id |
| PATCH /communities/:id/posts/:post | action like, unlike, report with reason, or moderator hide | updated flag |
| GET /health | public | process health after database startup |

A missing or expired session returns 401. Authenticated requests that lack permission can receive 403 or a resource-specific 404. Inspect route tests for repeatable request/response examples, including failures. [Express integration tests](../backend/test/local-api.test.js) · [Postman collection](../postman/collections/io-chat)
