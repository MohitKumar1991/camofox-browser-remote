# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What This Is

Anti-detection browser automation server for AI agents, powered by Camoufox (Firefox fork with C++ fingerprint spoofing). Exposes a REST API on port 9377 that provides accessibility snapshots with element refs (`e1`, `e2`...) instead of raw HTML, making it token-efficient for LLM agents.

Published as `@askjo/camofox-browser` on npm. Also installable as an OpenClaw plugin.

## Commands

```bash
npm start                # Start server (downloads Camoufox ~300MB on first run via postinstall)
npm test                 # All tests (e2e + unit, sequential via --runInBand)
npm run test:e2e         # E2E tests only
npm run test:live        # Live site tests (Google, Reddit) — requires RUN_LIVE_TESTS=1
npm run test:debug       # Tests with server stdout visible (DEBUG_SERVER=1)
./run.sh                 # Dev mode with nodemon auto-reload, logs to /tmp/camofox-browser.log
./run.sh -p 8080         # Dev mode on custom port
```

Run a single test file:
```bash
npx jest tests/unit/macros.test.js
npx jest tests/e2e/navigation.test.js
```

Tests run sequentially (`maxWorkers: 1`) with 60s timeout per test. The test harness starts its own server instance per suite via `tests/helpers/startServer.js`.

## Architecture

```
plugin.ts (OpenClaw entry) ──HTTP──▶ server.js (Express REST API, port 9377)
                                         │
                                         ▼
                                    Camoufox (headless Firefox)
                                         │
                                    ┌────┴────┐
                              BrowserContext  BrowserContext   ← one per userId
                                    │              │
                              TabGroup(s)    TabGroup(s)      ← grouped by sessionKey
                                 │  │            │
                               Tab  Tab        Tab            ← Playwright Page objects
```

**Two entry points:**
- `server.js` — Standalone Express server (CommonJS). The actual browser automation engine. ~1500 lines, no build step.
- `plugin.ts` — OpenClaw plugin wrapper (TypeScript, transpiled by OpenClaw at load time). Registers 10 tools, spawns `server.js` as a child process, and proxies tool calls as HTTP requests.

**Communication is always HTTP.** The plugin calls `server.js` via `fetch()`. The server can run on a different machine — just set `url` in plugin config.

**Session model:**
- `userId` → `BrowserContext` (isolated cookies/storage)
- `sessionKey` → Tab Group within a session (conversation grouping)
- `tabId` → Individual `Page` object

**Element refs:** `buildRefs()` extracts an ARIA snapshot, assigns `e1`, `e2`, `e3`... to interactive elements, and `refToLocator()` converts them back to Playwright locators with `nth()` disambiguation. Refs reset on navigation.

### Key lib modules

- `lib/config.js` — Centralized env var reader. All `process.env` access is isolated here (scanner false-positive avoidance).
- `lib/launcher.js` — Spawns `server.js` as child process with env var whitelist.
- `lib/cookies.js` — Parses Netscape-format cookie files into Playwright cookie objects.
- `lib/macros.js` — Maps 14 search macros (`@google_search`, `@reddit_subreddit`, etc.) to pre-formed URLs.

## Critical Conventions

**Environment variable security (CONTRIBUTING.md):**
- Never pass `...process.env` to child processes. Only explicit whitelist (see `lib/config.js:serverEnv`).
- Never use `dotenv` or load `.env` files. Users may have `.env` with secrets that should not be loaded.
- If adding a new env var, add it to the whitelist in both `lib/config.js` and `tests/helpers/startServer.js`.

**Code style:**
- No comments explaining what code does — keep it readable without them.
- `const` by default, `let` only when reassignment is needed.
- Error responses: `{ error: "message" }` with appropriate HTTP status.
- All tab operations require `userId` for session isolation.

**Server constants (in server.js):**
- `SESSION_TIMEOUT_MS`: 30 min
- `MAX_SNAPSHOT_NODES`: 500
- `MAX_SESSIONS`: 50
- `MAX_TABS_PER_SESSION`: 10
- `INTERACTIVE_ROLES`: button, link, textbox, checkbox, radio, menuitem, tab, searchbox, slider, spinbutton, switch (combobox excluded to avoid date pickers)

## Modes

Two installation/runtime modes controlled by `CAMOFOX_MODE`:
- **`local`** (default) — Full install with Camoufox binary. Server runs on the same machine.
- **`remote`** — Skips binary download on install. Plugin connects to a remote server (e.g., via Tailscale). Set before `npm install` and at runtime.

Remote mode: browser on Mac (GPU, residential IP), agent on VPC. Connected via Tailscale VPN.

## Environment Variables

| Variable | Purpose | Default |
|----------|---------|---------|
| `CAMOFOX_MODE` | `local` or `remote` | `local` |
| `CAMOFOX_PORT` | Server port | `9377` |
| `CAMOFOX_HOST` | Bind address (e.g., Tailscale IP) | all interfaces |
| `CAMOFOX_API_KEY` | Enables cookie import endpoint (disabled if unset) | — |
| `CAMOFOX_ADMIN_KEY` | Required for `POST /stop` | — |
| `CAMOFOX_COOKIES_DIR` | Cookie file directory | `~/.camofox/cookies` |
| `PROXY_HOST/PORT/USERNAME/PASSWORD` | Proxy with auto GeoIP | — |

## Testing Architecture

Tests use their own Express test site (`tests/helpers/testSite.js`) serving `/pageA`, `/pageB`, `/links`, `/form` etc. The `startServer.js` helper spawns `server.js` on a random port for each test suite, returning a `{ baseUrl, kill }` object. `client.js` wraps HTTP calls.

Live tests (`tests/live/`) hit real Google and Reddit — gated behind `RUN_LIVE_TESTS=1`.
