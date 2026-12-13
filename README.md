# io.chat

io.chat is a communication and language-learning application built on React, Express, MongoDB and Stream Chat and Video. The application retains its existing user records and conversation IDs. The current working tree adds opt-in writing and translation, news discovery, communities and a private workspace.

Translation supports Microsoft Azure Translator and LibreTranslate. The backend example selects Azure. Set the resource key in the backend environment and choose a target language in Settings. Existing LibreTranslate-only configurations continue to work. [Translation setup](LOCAL_SETUP_GUIDE.md#optional-services)

## Start here

Select your photo or name above **Log out** to edit your display name, username, bio and picture. On mobile, open the navigation drawer first. Choose **Save changes** to publish your edits.

- [Local installation and tests](LOCAL_SETUP_GUIDE.md)
- [Baseline audit, defect register and prioritized roadmap](docs/AUDIT.md)
- [HTTP API](docs/API.md)
- [Deployment, privacy, provider costs and migrations](docs/OPERATIONS.md)
- [Phase results, verification and outstanding work](docs/DELIVERY.md)

## Application architecture

| Layer | Responsibilities |
|---|---|
| frontend/src/pages and components | Authenticated routing, responsive navigation, SDK message/call views, previewing generated text, community discussions and personal workspace |
| frontend/src/lib and hooks | Session renewal, TanStack Query caching, SDK tokens, account-scoped operations and consent controls |
| backend/src/routes and controllers | Authentication, membership and ownership checks, parameter validation, provider budgets and HTTP responses |
| backend/src/services | English corrections, dynamic translation catalogs, model generation, news aggregation and communication provisioning |
| backend/src/models | Accounts, sessions, friend requests, private entries, communities, posts and user reports |
| Stream | Real-time messages, uploads, reactions, presence, read state, call participants and media transport |

The browser connects directly to Stream after obtaining a scoped identity token. The backend provisions the established two-person room after checking both friendship records and block lists. Hosted Stream role settings must enforce member-only access. Drafts, chat excerpts and publisher content reach configured processing providers only through the corresponding user-facing controls. Deployment owners must configure AI, translation, news and media services before enabling them in production.

## Repository commands

```sh
npm ci --prefix backend
npm ci --prefix frontend
npm --prefix backend run dev
npm --prefix frontend run dev
```

Run the two development servers in separate terminals. The example files in each package document configuration. The test and release report identifies which operations were exercised against local fixtures and which still require a live service.
