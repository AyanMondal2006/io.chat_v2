# io.chat baseline at c2c1377

This inventory describes the checkout before the changes in this working tree. The highest priority finding is the exposure of account password hashes through ordinary API responses. Determine whether the affected version was deployed and review access logs and account notification obligations with the deployment owner. Logs and production data were outside this audit.

## Architecture and dependency inventory

The root package runs two separately locked Node packages. The React SPA uses Vite, Tailwind and DaisyUI. React Router gates pages on the TanStack Query session and onboarding flag. Zustand stores the theme. Axios sends credentials and a browser-stored bearer fallback. Express controllers call Mongoose and external services. MongoDB owns the account profile, friends array and invitation documents. Stream owns messages, history, reactions, attachments, presence and calls. The browser connects directly to Stream after obtaining a server-signed token. The Express service has no messaging socket server. Avatar and flag providers receive image requests.

| Package | Baseline locked versions |
|---|---|
| Browser | React / React DOM 19.3.1, Router 8.4.0, Query 5.104.3, Axios 1.20.0, Zustand 5.0.15, Lucide 1.59.0, react-hot-toast 2.6.1 |
| Communications | stream-chat 9.54.0 in both packages, stream-chat-react 14.13.2, video-react-sdk 1.44.0 |
| Build | Vite 8.3.4, React plugin 6.1.2, Tailwind 3.4.19, DaisyUI 4.12.24, PostCSS 8.5.31, ESLint 10.13.0 |
| API | Express 5.3.0, Mongoose 9.11.2, JWT 9.0.3, bcryptjs 3.0.3, cors 2.8.6, cookie-parser 1.4.7, dotenv 18.0.8 |
| Unused candidates | No baseline calls to openai 7.43.0. No scripts require frontend init 0.1.2 or npx 10.2.2. |

## Existing functionality and contracts

| Area | Entry point and baseline behavior |
|---|---|
| Authentication | POST auth/signup, login, logout and onboarding. GET auth/me and random-avatar. Seven-day JWT, bcrypt cost 10, production Secure HttpOnly SameSite=None cookie, bearer fallback. |
| Friends | GET users, users/friends, users/friend-requests and users/outgoing-friend-requests. POST users/friend-request/:id, PUT users/friend-request/:id/accept. UI searches profiles locally. |
| Chat | GET chat/token. Chat dashboard lists friends. A sorted pair of IDs selects the existing Stream messaging channel. SDK message list, composer, reactions, threads and read state, search and jump to message. |
| Calls | An explicit action posts a join link. The call page joins a Stream default call using the channel ID. SpeakerLayout and CallControls render media. |
| Writing | POST chat/correct proxies up to 5,000 characters to LanguageTool. A manual button previews the first replacement per match and applies the whole draft. |
| Translation | POST chat/translate accepts hi, en or bn. UI always requests hi. LibreTranslate uses auto source, then silently falls back to an unofficial Google endpoint. |
| Deployment | Vercel SPA rewrite, Render commands in prose, optional monolithic static hosting. Routes above have /api/ and root aliases. GET /api/health reports process health. |

## Issues and priorities

| Issue | Root cause | Affected files | Severity | Proposed solution |
|---|---|---|---|---|
| Other users' password hashes and private profile fields in recommendations | Unprojected User.find and default password serialization | models/User.js, controllers/user.controller.js, auth.controller.js | Critical | Use a public projection, exclude password by default and redact JSON on every document |
| Dependency advisories | Locked MongoDB driver and transitive HTTP / websocket dependencies | both package-lock.json files | Critical | Refresh compatible locks and rerun advisory checks |
| Onboarding accepts unrelated account fields | Request body spread directly into a database update | auth.controller.js | High | Allowlist editable profile fields and validate types and lengths |
| Cross-origin authenticated requests from unrelated sites | Broad Vercel wildcard and permissive localhost matching, no write-origin rejection | server.js | High | Exact trusted origins and validation before mutations |
| Grammar check loses whitespace or applies a stale draft | Both layers trim the text, requests have no snapshot guard, no debounce or cancellation | correction.controller.js, GrammarCorrectionComposer.jsx, lib/api.js | High | Preserve offsets and whitespace, debounce opt-in analysis, abort superseded checks and verify the current draft on acceptance |
| Public grammar service unsuitable for automatic checks | Hardcoded URL, public endpoint prohibits automated requests | correction.controller.js | High | Configured self-hosted or licensed endpoint and a limited offline fallback. [Provider policy](https://dev.languagetool.org/public-http-api.html) |
| Mobile menu button does nothing | State toggles desktop width while hidden lg:flex removes the only menu on narrow screens | Layout.jsx, Navbar.jsx, Sidebar.jsx | High | Separate responsive modal drawer and desktop collapse state |
| Unintended translation disclosure | Hardcoded third-party fallback receives private message text on primary failure | translation.controller.js | High | Explicit provider configuration and dynamic capabilities |
| Expired sessions show internal errors | JWT verification exceptions share database failure handling | auth.middleware.js | Medium | Return 401 for invalid or expired credentials |
| Call initialization / cleanup | Unsafe tokenData.token access, no leave/disconnect cleanup, navigation during render | CallPage.jsx | High | Gate initialization and dispose acquired resources even during route changes |
| Chat can spin indefinitely | Error branch clears the channel, render treats missing channel as loading | ChatPage.jsx, lib/stream.js | High | Propagate signing errors, distinguish initialization failure and enable retry |
| Mutual consent enforcement depends on hosted permissions | Client chooses the channel members and call ID, server issues general Stream tokens | ChatPage.jsx, CallPage.jsx, chat.controller.js | High | Server-authorized channel/call provisioning and verify hosted client role restrictions |
| Multi-write friendship and duplicate requests | Check-then-create and three independent acceptance writes | user.controller.js, models/FriendRequest.js | Medium | Idempotent repair, unique pair index after duplicate review, transactions where supported |
| Slow initial load and inconsistent themes | All pages and video SDK eagerly imported. Several layouts hardcode dark colors | App.jsx, main.jsx, index.css, pages | Medium | Split routes, lazy-load SDK CSS and use theme tokens |
| Health may go green before DB startup | Database connects after listen, static path depends on working directory | server.js, lib/db.js | Medium | Validate config and connect before listening, make static path module-relative |
| Excess data / cost and weak rate controls | Unbounded recommendation and invitation queries, no provider budgets or pagination | user.controller.js, chat.route.js | Medium | Index, paginate and rate-limit authenticated provider operations |
| Session and media privacy | Bearer fallback readable by scripts, logout clears cookie without server revocation. Stream controls uploads and media authorization | lib/axios.js, auth.controller.js, Stream project settings | High | Plan session revocation and managed upload policy, verify against a staging project |
| Misleading setup and feature claims | Node 18 guidance, missing env templates, docs imply verified decline and latency | README.md, LOCAL_SETUP_GUIDE.md | Low | Give reproducible setup and mark verification status |

## Baseline measurements and evidence

On Windows with Node 24.19.0 and npm 11.17.0 both locked installs succeeded. Frontend lint passed. Vite production build completed in 3.58 seconds. Entry JS was 2,607.10 kB (756.15 kB gzip), CSS 542.68 kB (78.43 kB gzip). These are single-build measurements. There were no committed test scripts or test suites. A local stubbed correction request reproduced loss of leading and trailing spaces with zero provider matches.

Starting the backend without environment variables briefly bound port 5001, then exited with missing Mongo URI. No staging keys were present. Source inspection establishes the wiring for authentication, chat, reactions, history, translation and calls. It does not establish live delivery, successful media negotiation or real provider accuracy. Baseline production npm audits reported backend 2 critical / 3 high and frontend 3 high / 4 moderate findings (including dependency chains). The Postman CLI installed here is 1.76.0 and does not support the signed-in status/context-graph workflow. External API consumers could not be inventoried.

## Prioritized delivery sequence

1. Contain account exposure, constrain writes and origins, patch vulnerable dependencies, fix grammar and mobile navigation. Exercise real MongoDB and a browser locally.
2. Restore reliable chat/call lifecycle, verify existing SDK behavior with two isolated accounts, split routes and unify navigation.
3. Introduce configured translation providers, consented writing and summarization, then licensed news and private workspace data. Gate external features on configuration. Keep Stream as the communication system of record.
4. Build social moderation, learning and exchange features with owner-scoped data. Verify hosted permission enforcement and participant consent before captions or stored transcripts.
5. Release after two-device calls, cross-browser regression, backup/restore tests, cost review and production rights review. Use additive migrations and explicit rollback instructions.
