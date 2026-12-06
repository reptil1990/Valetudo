# Mirror / Window Lines (Map Filter) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The owner can draw lines on mirrors, windows and glass doors; everything the lidar "saw" behind such a line is removed from the map Valetudo hands out.

**Architecture:** A pure filter function in the backend post-processes every map before it is stored in the robot state, so both UIs and MQTT get the cleaned map; the unfiltered map stays available for the editor. The lines live in the Valetudo config. The Glass map editor gets a mode to draw the lines with an animated preview that runs the same algorithm in the browser.

**Tech Stack:** backend CommonJS + express + node:test; `frontend-next` React 19 + TS + Vitest; shared API layer in `frontend/src/api`.

**Spec:** this document. The owner approved behaviour and animation on 2026-12-06 from the interactive demo `local/mapmock/template4.html` (git-ignored; its `compute()` is the reference algorithm, its `draw()` the reference animation).

## Design (approved)

- The robot's own map cannot be changed; this is a display filter. The robot still believes the area exists.
- A "glass line" is a straight segment in map coordinates (cm, same system as virtual walls). No side has to be given.
- Algorithm (per map, on the pixel grid; a pixel is "floor" if it belongs to a `floor` or `segment` layer):
  1. Rasterise every line with Bresenham into `blocked`.
  2. Start = floor pixel nearest to the charger location (within 6 px), not blocked; if there is no charger entity use the robot position; if neither yields a start, return the map unfiltered.
  3. 4-connected BFS over non-blocked floor pixels from the start → `reached` (the BFS depth is what the animation shows).
  4. `nearKept` = all pixels within Chebyshev distance 2 of a reached floor pixel.
  5. Candidates = non-blocked pixels that are unreached floor, or wall pixels that are not `nearKept`.
  6. Seeds = candidates within Chebyshev distance 1 of a blocked pixel; flood from the seeds over candidates with Chebyshev radius 3 (jumps small gaps so no specks remain) → `behind`.
  7. Remove `behind` pixels from their layers. Areas that were unreachable already without a line (furniture pockets) are therefore kept unless they hang on a line.
- After filtering, each layer's pixel count, area and dimensions and the map's total area are recomputed; layers that end up empty are dropped. Entities are left as they are.
- Safety: with zero lines the map object is passed through untouched (no cost). The filter never throws into the map pipeline (on any error: log once, pass the unfiltered map).
- Editor (Glass UI only): a mode "Mirrors & windows" in the map editor. Lines are drawn/moved/deleted like virtual walls (yellow `#ffd24a` line with white round handles). While editing the map shows the unfiltered map; after each change the preview animation plays: blue flood from the charger (white wave front, ~1.8 s), then the area behind turns red (`#ff4d6d`), then fades out (~0.7 s). A status line says how many m² are removed, or — when a line cuts nothing off — "This line does not close the opening: the area behind is still reachable around it." Respect `prefers-reduced-motion` (skip to the end state). "Save" stores the lines; leaving with unsaved changes asks as the other editor modes do.
- Works on every robot (needs no capability); the entry is always shown in the editor.
- Known limitation (document in the UI help text): lines are stored once, not per floor/map; with several maps the lines of one map can cut another.

## Global Constraints

- Config: `valetudo.customizations.glassLines`: array (max 20) of `{ "x1": int, "y1": int, "x2": int, "y2": int }` (cm, each 0…map size, validated as integers 0…100000), optional in the schema, default `[]`; old configs keep loading.
- REST: `GET /api/v2/valetudo/config/customizations/map/glass_lines` → `{"lines": [...]}`; `PUT` same body replaces all → 200, re-filters the current map immediately and emits a map update; invalid → 400. Unfiltered map: `GET /api/v2/robot/state/map/unfiltered` (same format as `/robot/state/map`). Both documented in OpenAPI so validation works.
- Shared API layer names: type `GlassLine = {x1: number; y1: number; x2: number; y2: number}`; `fetchGlassLines`, `sendGlassLines`, `useGlassLinesQuery`, `useGlassLinesMutation` (mutation also invalidates the map query); `fetchUnfilteredMap`, `useUnfilteredMapQuery`.
- Backend filter: `backend/lib/utils/GlassLineMapFilter.js` exporting `filterMap(map: ValetudoMap, lines: Array<GlassLine>): ValetudoMap` (pure, returns the same object when `lines` is empty). Frontend twin: `frontend-next/src/map/glass/glassLineFilter.ts` exporting `computeGlassFilter(map, lines)` → `{depth: Int32Array, maxDepth: number, behindFloor: Uint8Array, behindWall: Uint8Array, removedArea: number, totalArea: number, width, height, offsetX, offsetY}`. Both must give identical `behind` sets for the shared fixtures in the tests (small hand-made grids, described in the tests, no private map data).
- Classic UI unchanged (it simply shows the filtered map). No `@mui/*` in `frontend-next`. UI text in English. Comments only where the "why" is not obvious.
- All suites green: backend tests + lint; `frontend` lint/ts-check/build; `frontend-next` lint/ts-check/test/build.
- Commits on branch `glass-desktop-layout`, not pushed, each ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never commit `local/`, `My Robot/`, `.superpowers/`, `.claude/`. No IP addresses/hostnames in committed files. Never `npm … --ignore-scripts`.

## Review Focus

1. Line that does not close the opening → nothing removed, UI says so.
2. Line drawn straight through the middle of a real room → the half without the charger disappears (expected and visible in the preview before saving); robot position entity then lies outside the floor — must not crash either UI.
3. No charger and no robot position in the map, empty map, map without wall layer → unfiltered, no exception.
4. Map updates arrive every second while cleaning: filter cost on a 1024×1024 map must stay small (typed arrays, no per-pixel objects; test with a timing assertion generous enough for CI, e.g. < 500 ms on a 1000×1000 synthetic map).
5. Lines outside the map bounds or of zero length → ignored.

---

### Task 1: Backend filter, config, endpoints, API layer

**Files:** `backend/lib/utils/GlassLineMapFilter.js`, hook into the place where robots publish a new map (find the single point all robot implementations go through; keep the unfiltered map reachable), `backend/lib/res/default_config.json`, `backend/lib/doc/Configuration.openapi.json`, `backend/lib/webserver/ValetudoRouter.js` + `RobotRouter.js` (+ their OpenAPI docs), tests `backend/test/lib/utils/GlassLineMapFilter_test.js`, `backend/test/lib/webserver/GlassLines_test.js`; `frontend/src/api/{client.ts,hooks.ts,types.ts}`.

- [ ] Tests first: the algorithm on hand-made grids (room + ghost area through a gap; line too short; pocket not on the line is kept; specks within radius 3 removed; walls next to kept floor kept; no charger → unfiltered; zero lines → same object; metadata recomputed; timing); endpoints (default, round trip, 400s, PUT triggers re-filter + map update event, unfiltered endpoint returns the raw map).
- [ ] Implement. Suites green. Commit `feat(map): Glass lines that hide lidar ghosts behind mirrors and windows`.

### Task 2: Editor mode with animated preview (Glass UI)

**Files:** `frontend-next/src/map/glass/**` (filter twin, animation overlay, tests), `frontend-next/src/map/EditMapPage.tsx` + `src/map/edit/**` (new mode, wiring), engine additions only as needed.

**Interfaces:** consumes Task 1's API-layer names; the engine/editor state after the map-look work (plan `2026-12-06-glass-map-look.md`, Task 2) — start only when that is committed.

- [ ] Tests first: filter twin on the same fixtures as the backend; mode shows existing lines; drawing a line triggers the preview and the status text (removed m² / "does not close the opening"); save sends all lines; delete; unsaved-changes guard; reduced motion jumps to the end state.
- [ ] Implement to match the demo; browser check on the mock robot with the real floor plan intercepted from `local/mapmock/map.json` (phone + desktop). Commit `feat(ui): Draw mirror and window lines in the map editor`.

### Task 3: Final verification and S5 deploy (orchestrator)
