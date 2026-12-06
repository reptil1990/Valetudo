# Glass Map Look + Per-Room Colours Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The map of the Glass UI gets the look the owner picked (mockup "J"): unchanged pixel map in the Glass palette, room name pills instead of triangles, new robot/dock/virtual-wall symbols; and every room can be given a fixed colour that is stored on the robot.

**Architecture:** The pixel rendering stays in the shared `MapLayerManager` (classic UI must render exactly as before); it gains an optional per-segment colour override. Labels and symbols are Glass-only map structures swapped in through the same Vite alias mechanism already used for `ObstacleMapStructure`, or drawn by the Glass engine. Colours live in the Valetudo config under `valetudo.customizations.segmentColors` and are exposed by a small REST endpoint.

**Tech Stack:** backend CommonJS + express + node:test; `frontend-next` React 19 + TS + CSS Modules + Vitest; shared API layer in `frontend/src/api`.

**Spec:** this document (owner approved the design in conversation on 2026-12-06; mockup: `local/mapmock/template3.html`, variant J, screenshot `local/mapmock/shot4.png` bottom left).

## Design (approved)

- Pixel map unchanged in geometry. Room colours: Glass palette `#4f8cff #2fd0a5 #a78bfa #ffb057 #ff7eb6` (auto-assigned by the existing four-colour solver), walls as a dark gap (map background colour), path white ~80 %.
- Room label: glass pill (dark translucent capsule, thin light border, soft shadow) with room name (600 weight, white) and area in m² (muted, one decimal, locale-independent "12.3 m²"). Replaces the triangle. Selected rooms: pill highlighted in the accent colour and, when order matters, prefixed with the order number as today. A room with no name shows its id as today.
- Symbols: robot = white disc with blue ring, lidar turret dot, soft halo and a view cone in heading direction; charger = green rounded square with white bolt; virtual wall = line with round white handle dots at both ends; no-go / no-mop areas = thinner (2 px) borders, same fill colours as today.
- Per-room colour: on the Rooms page each room tile shows a colour swatch; tapping it opens a sheet with ten preset colours, a free colour picker (`<input type="color">`) and "Automatic" (removes the override). Rooms without an override keep the automatic colour.
- Stored on the robot per segment id. Unknown ids are harmless; ids that vanish (split/merge/new map) simply fall back to automatic.
- Classic UI: no visual change.

## Global Constraints

- Classic UI (`frontend/`) renders pixel-identically to before; changes to shared files are additive and optional.
- No `@mui/*` in `frontend-next`. UI text in English. Comments only where the "why" is not obvious.
- Colour values are strings matching `^#[0-9a-fA-F]{6}$`.
- Config: `valetudo.customizations.segmentColors` is an object `{ "<segmentId>": "#rrggbb" }`, optional in the schema, default `{}`; an existing config without the key keeps loading; at most 200 entries.
- REST: `GET /api/v2/valetudo/config/customizations/map` → `{"segmentColors": {…}}`; `PUT` same body replaces the whole map → 200; invalid body → 400. Documented in the router's OpenAPI doc so validation works.
- Shared API layer names: `fetchMapCustomizations`, `sendMapCustomizations`, `useMapCustomizationsQuery`, `useMapCustomizationsMutation`, type `MapCustomizations = {segmentColors: Record<string, string>}`.
- All suites green: backend tests + lint; `frontend` lint/ts-check/build; `frontend-next` lint/ts-check/test/build.
- Commits on branch `glass-desktop-layout`, not pushed, each ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never commit `local/`, `My Robot/`, `.superpowers/`, `.claude/`. No IP addresses or hostnames in committed files. Never `npm … --ignore-scripts`.

## Review Focus

1. Config without the new key, or with garbage in it (`"segmentColors": {"16": "red"}`): loads / is rejected by the PUT with 400; never breaks startup for a valid old config.
2. Override for a segment id that no longer exists: ignored silently, map renders.
3. Two neighbouring rooms given the same colour by the user: allowed, rendered as chosen.
4. Long room names and very small rooms: pill stays readable, does not grow beyond a sane width (ellipsis), and still hit-tests for room selection.
5. Label/symbol scale while zooming: pills and symbols keep a constant on-screen size like today's icons; hit targets stay ≥ 44 px on touch.

---

### Task 1: Backend setting + endpoint + shared API layer

**Files:** `backend/lib/res/default_config.json`, `backend/lib/doc/Configuration.openapi.json`, `backend/lib/webserver/ValetudoRouter.js` (+ its `doc/*.openapi.json`), test `backend/test/lib/webserver/MapCustomizations_test.js`; `frontend/src/api/{client.ts,hooks.ts,types.ts}`.

- [ ] Tests first: GET default `{segmentColors: {}}`; PUT round trip; PUT replaces (removed key is gone); PUT with `"red"`, with a non-object, with 201 entries → 400; config file without the key loads.
- [ ] Implement, including the four API-layer names above (mutation invalidates/updates the query). Suites green. Commit `feat(webserver): Per-room map colours in the config`.

### Task 2: Map look J in the Glass UI

**Files:** `frontend/src/map/{MapLayerManager.ts,MapLayerManagerUtils.ts,MapLayerManager.worker.ts,utils/types.ts}` (optional `segmentColorOverrides: Record<string, string>`), `frontend-next/src/map/engine/{MapEngine.ts,palette.ts}` + new Glass structures (segment label pill, robot, charger, virtual wall, thinner area borders) and Vite/Vitest alias entries as needed, wiring of `useMapCustomizationsQuery` into the pages that create the engine (live map, map editor, rooms/home previews, full maps).

**Interfaces:** consumes Task 1's hooks; produces `MapEngine.setSegmentColors(colors: Record<string, string>): void` (redraws only when changed).

- [ ] Tests first: override reaches the layer manager and changes the drawn colour of that segment only; unknown id ignored; label structure draws name + area, selected state, order number, ellipsis for long names; hit test of the pill selects the room.
- [ ] Implement to match the mockup; verify in a browser on the mock robot at phone and desktop size, dark and light theme, zoomed in/out; screenshots to `local/shots/map/`. Classic UI screenshot before/after identical. Commit `feat(ui): New map look with room pills and symbols`.

### Task 3: Colour per room on the Rooms page

**Files:** `frontend-next/src/robot/rooms/**` (+ a small `ColorSheet` component under `src/components` if reusable), tests next to them.

**Interfaces:** consumes Task 1's hooks only.

- [ ] Tests first: swatch shows the override or an "automatic" look; choosing a preset sends the full map with that id set; "Automatic" removes the id; free picker value is sent on confirm; failure reverts and toasts; tapping the swatch does not toggle the room's selection.
- [ ] Implement; browser check on the mock robot (phone + desktop). Commit `feat(ui): Choose a colour per room`.

### Task 4: Final verification and S5 deploy (orchestrator)

- [ ] Full suites, build, armv7 build, deploy to the S5 with backup + md5, read-only check.
