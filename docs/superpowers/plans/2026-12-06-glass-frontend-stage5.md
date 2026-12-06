# Glass Frontend – Stage 5 (UI choice) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Both UIs ship permanently; a setting stored on the robot decides which one opens at `/`, and each UI stays reachable at a fixed address.

**Architecture:** The backend keeps serving the classic build's files at `/` exactly as today (so nothing that depends on the old paths breaks). New: `/classic/` serves the classic `index.html` with an injected `<base href="/">` (its relative asset, API and link URLs then resolve against `/`), `/next/` serves the new UI as before, and when the setting is `glass` a request for the document at `/` is redirected to `/next/`. The setting lives in the Valetudo config as `webserver.defaultUi` and is exposed through a small REST endpoint that both UIs use.

**Tech Stack:** backend CommonJS + express + node:test; both frontends as before.

**Spec:** `docs/superpowers/specs/2026-12-05-glass-frontend-design.md` (stage 5, owner decision "both UIs stay, selectable in the options")

**Decision note:** the owner asked for the work to be finished unattended; the storage location (robot config, applies to all devices) and the default (`classic`) are the designer's documented proposal from the spec and are implemented as such.

## Global Constraints

- Default behaviour without the setting, or with `classic`, is byte-for-byte today's behaviour at `/`.
- The redirect applies only to `GET /` and `GET /index.html`, never to `/api/**`, `/_ssdp/**`, `/swagger/**`, static assets, `/classic/**` or `/next/**`; it is sent with `Cache-Control: no-store` and status 302.
- Config schema (`backend/lib/doc/Configuration.openapi.json`) and defaults (`backend/lib/res/default_config.json`) are extended together; an existing config without the key keeps loading (the key is optional, default applied by merge).
- The REST endpoint is documented in the OpenAPI docs like its neighbours so request validation keeps working.
- No `@mui/*` in `frontend-next`. UI text in English. Comments only where the "why" is not obvious.
- All suites green: backend tests + lint, both frontends' lint, ts-check, build; `frontend-next` tests.
- Commits on `glass-frontend`, not pushed by the implementer, each ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Lock-in:** with `glass` selected, the classic UI must still be reachable (`/classic/`) and able to switch back; with `classic` selected the new UI is reachable at `/next/` and can switch. → backend + UI tests.
2. **Invalid value** in the config file or the PUT body (`"foo"`): rejected with 400 / falls back to `classic`; never a redirect loop. → backend tests.
3. **Classic UI under `/classic/`:** assets load, API calls go to `/api/v2/...`, hash routes and the links to Swagger and the new UI work. → backend test for the injected base tag + browser check.
4. **Missing new-UI build** (dev setups): with `glass` selected but no `frontend-next/build`, `/` serves the classic UI instead of redirecting to a 404. → backend test.
5. **Robot not provisioned:** the redirect must not get in the way of provisioning – both UIs have a provisioning page; verify the new one is shown when `glass` is selected. → browser check with simulated state.

---

### Task 1: Backend – setting, endpoint, routing

**Files:**
- Modify: `backend/lib/res/default_config.json` (`webserver.defaultUi: "classic"`), `backend/lib/doc/Configuration.openapi.json` (enum `classic` | `glass`, optional), `backend/lib/webserver/WebServer.js`, `backend/lib/webserver/ValetudoRouter.js` (+ its `doc/*.openapi.json`), `backend/lib/webserver/mountNextFrontend.js` or a new `backend/lib/webserver/mountFrontends.js`
- Test: `backend/test/lib/webserver/UiChoice_test.js`

**Interfaces (produced):**
- `GET /api/v2/valetudo/config/interfaces/http/ui` → `{"defaultUi": "classic" | "glass"}`
- `PUT /api/v2/valetudo/config/interfaces/http/ui` with the same body → 200; invalid → 400. Takes effect immediately (no restart): the routing reads the current config value per request.
- `mountFrontends(app, {classicBuildDir, nextBuildDir, getDefaultUi})` implementing the routing rules above.

- [ ] Tests first (node:test with a temp dir for both builds): default → `/` serves classic index; `glass` → `/` and `/index.html` 302 to `/next/` with `no-store`; `/api/x`, `/static/a.js`, `/classic/`, `/next/` never redirected; `/classic/` returns the classic index with `<base href="/">` right after `<head>`; `glass` without a next build → classic served; endpoint GET/PUT round trip; PUT `{"defaultUi":"foo"}` → 400.
- [ ] Implement; `npm test --workspace=backend` and backend lint green; commit `feat(webserver): Selectable default UI`.

### Task 2: Both UIs – the setting and the cross links

**Files:**
- Modify (shared API layer): `frontend/src/api/{client.ts,hooks.ts,types.ts}` – `fetchDefaultUi`, `sendDefaultUi`, `useDefaultUiQuery`, `useDefaultUiMutation`
- Modify (classic UI): `frontend/src/options/ValetudoOptions.tsx` – a list item "Default user interface" (select: "Classic" / "Glass (new)"), with a hint that the other one stays reachable; rename the menu entry "New UI (preview)" to "New UI" in `frontend/src/components/ValetudoAppBar.tsx`
- Modify (new UI): `frontend-next/src/valetudo/options/**` – a `SettingRow` "Default user interface" with a `SelectSheet` (same two options and hint); `frontend-next/src/pages/MorePage.tsx` + `src/shell/ClassicLink.tsx` – "Back to classic UI" → "Open classic UI", pointing to `../classic/`
- Test: `frontend-next/src/valetudo/options/__tests__/*`, `src/pages/__tests__/MorePage.test.tsx`

- [ ] Tests first (new UI): the row shows the server value, selecting "Classic" sends `{defaultUi: "classic"}`, failure reverts and toasts; the More link points to `../classic/`.
- [ ] Implement both UIs; all frontend commands green; browser check on the mock robot: switch to Glass in the classic UI → `/` opens the new UI; "Open classic UI" → `/classic/` works incl. a hash route and an API-backed page; switch back to Classic in the new UI → `/` opens classic. Commit `feat(ui): Choose the default UI in the options`.

### Task 3: Final verification and delivery (orchestrator)

- [ ] Full suites, bundle sizes, MUI grep, parity table from stage 4.
- [ ] armv7 build, deploy to the S5 with backup + md5; read-only checks there; leave `defaultUi` at `classic`.
- [ ] Changelog, README, merge to `master`, push.
