# Glass Frontend – Stage 2 (Map) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The new UI gets its own full map: live map with room/zone/go-to actions, map editing, and obstacle images, in the glass look – so "Open map" no longer leaves the new UI.

**Architecture:** The view-only renderer from stage 1 (`frontend-next/src/map/useMapRenderer.ts`) grows into a map engine that also drives the old frontend's MUI-free `StructureManager` and structures (imported via `@classic/map/...`, not copied). Pages and on-map controls are new, built from the stage-1 component set. Robot commands go through the shared `@api` hooks only.

**Tech Stack:** as stage 1 (React 19, TypeScript, Vite, CSS Modules, Vitest + Testing Library).

**Spec:** `docs/superpowers/specs/2026-12-05-glass-frontend-design.md` (stage 2 in "Stages")

**Execution mode:** main session orchestrates and reviews; each task goes to a fresh Opus 5.5 subagent. Tasks 2 and 3 may run in parallel in separate worktrees after Task 1.

## Global Constraints

- No `@mui/*`, no `@emotion/*` in `frontend-next` (dependency or bundle). `grep -rl "@mui\|emotion" frontend-next/build` must print nothing.
- UI text in English. Comments only where the "why" is not obvious. No features the old map does not have, except where a task says so.
- Desktop uses the full viewport width (owner requirement). Phone: the map page is full screen under the tab bar.
- Old frontend keeps working unchanged; edits there are limited to what a task lists and must be behaviour-neutral for the old UI.
- Feature logic mirrors the old implementation (same capability checks, same API calls, same limits such as max zone count / iteration counts from capability properties). Read the named old files; do not import MUI-coupled ones (`BaseMap.tsx`, `LiveMap.tsx`, `EditMap.tsx`, `Styled.tsx`, everything under `map/actions/`, `ObstacleMapStructure.tsx`).
- Text contrast ≥ 4.5:1, touch targets ≥ 44 px, reduced transparency/motion honoured. On-map glass controls use blur only on the control surfaces, never on a layer covering the canvas.
- `du -sb frontend-next/build` ≤ 2,400,000.
- Plain `npm ci` / `npm install` only, never `--ignore-scripts`. No private IPs/hostnames in committed files. Never commit `local/`, `My Robot/`, `.superpowers/`, `.claude/`.
- Commits on branch `glass-frontend` (or a worktree branch based on it), not pushed, each ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Each task ends green on lint, ts-check, test, build of `frontend-next`, plus lint and ts-check of `frontend` when old files were touched.

## Review Focus

1. **Robot without segments** (no `MapSegmentationCapability`, or a map with zero segments): Rooms mode is not offered; the map still works in view mode. → Task 2 tests.
2. **Action while another is pending or the robot is busy:** start buttons are disabled while a mutation is pending; no double submit on double tap. → Task 2 tests.
3. **Zone/restriction dragged outside the map or made tiny:** coordinates sent to the robot stay valid (same clamping/minimum size as the old structures); nothing throws. → Task 1 (engine) and Task 3 tests.
4. **Map update arrives while the user is editing** (SSE pushes a new map mid-drag): the user's unsaved structures and selection survive. → Task 1 tests.
5. **Leaving the edit page with unsaved changes:** a confirmation sheet appears (Discard / Stay). → Task 3 tests.

---

### Task 1: Map engine with structures, selection and palette

**Files:**
- Create: `frontend-next/src/map/engine/MapEngine.ts`, `engine/hitTesting.ts`, `engine/palette.ts`, `frontend-next/src/map/useMapEngine.ts`, `frontend-next/src/map/InteractiveMap.tsx` (+ css module)
- Modify: `frontend-next/src/map/useMapRenderer.ts` (becomes a thin wrapper or is replaced; `MapView` keeps its public props and behaviour), `frontend-next/src/map/MapView.tsx`
- Modify (old frontend, behaviour-neutral): `frontend/src/map/MapLayerManager.ts` – add `destroy(): void` that terminates the worker; add an optional constructor/`draw` parameter to supply segment colours (`{light: string[], dark: string[]}`), defaulting to today's colours.
- Test: `frontend-next/src/map/engine/__tests__/*.test.ts`

**Interfaces:**
- Consumes: `@classic/map/StructureManager`, `@classic/map/structures/**` (all MUI-free except `ObstacleMapStructure.tsx` – for obstacles create a MUI-free equivalent in `frontend-next` that only draws the marker and reports taps), `TouchHandler`, `MapLayerManager`, `PathDrawer`.
- Produces `MapEngine` (class, framework-free) with: `setMap(rawMap)`, `setPalette(mode)`, `destroy()`, `fit()`, `on(event, cb)` for `"tap-segment" (id)`, `"tap-structure" (structure)`, `"tap-map" ({x, y} in map coordinates)`, `"change"`; `setSelectedSegments(ids: string[], showOrder: boolean)`; `addClientStructure(s)`, `removeClientStructure(s)`, `getClientStructures()`, `clearClientStructures()`; `setInteractionMode("view" | "structures")`.
- Produces `useMapEngine(canvasRef, rawMap, opts)` and `<InteractiveMap rawMap engineRef? onReady? className? />` (canvas + engine wiring, fills its container).
- Produces `palette.ts`: glass-look segment colours for light and dark (8 colours each, saturated but calm, each ≥ 3:1 against the map background and distinguishable from the path colour); path, wall and floor colours per theme. `MapView` (dashboard tile) uses them too.
- Drawing: segments get the new palette; walls drawn 1 px darker than floor; client and map structures are drawn by the reused structure classes (their icons stay for now); robot and charger keep the stage-1 markers.
- Behaviour: structure dragging/resizing uses the structures' own `tap`/`translate` logic via `StructureManager` exactly as `BaseMap.tsx` does. A map update while client structures exist or segments are selected keeps both (Review Focus 4).

- [ ] **Step 1:** Tests first: `hitTesting` maps a tap inside a segment's pixels to its id and a tap outside to none (use the fixture `backend/test/lib/robots/dreame/res/map/1c_1096_fullcleanup.json`); `MapEngine.setMap` twice keeps `getClientStructures()` and selected segments; `destroy()` calls `MapLayerManager.destroy`; `palette` contrast assertions (≥ 3:1 vs background per theme).
- [ ] **Step 2:** Run, see failures. **Step 3:** Implement. **Step 4:** Old-frontend edits; `npm run ts-check --workspace=frontend` and lint green.
- [ ] **Step 5:** Browser smoke test against the mock robot and, via an XHR redirect to the fixture, a segmented map: tap selects a room (visible highlight + order number), pan/zoom unaffected, theme switch recolours. Screenshots to `local/shots/engine-*.png`.
- [ ] **Step 6:** All commands green. Commit `feat(ui): Map engine with structures, selection and glass palette`.

### Task 2: Live map page with room, zone and go-to actions

**Files:**
- Create: `frontend-next/src/map/LiveMapPage.tsx`, `map/live/{ModeSwitcher,SegmentActions,ZoneActions,GoToActions,MapToolbar}.tsx` (+ css modules)
- Modify: `frontend-next/src/routes.tsx` (route `/map`), `frontend-next/src/home/MapTile.tsx` ("Open map" → `/map` in-app link), `frontend-next/src/shell/navItems.ts` only if a nav entry is needed (none: the map is reached from the home tile and from Rooms later)
- Test: `frontend-next/src/map/live/__tests__/*.test.tsx`

**Interfaces:**
- Consumes: `InteractiveMap`, `MapEngine` API (Task 1); components; `useCapabilitiesSupported`; `@api` hooks used by the old `frontend/src/map/LiveMap.tsx`, `LiveMapModeSwitcher.tsx` and `actions/live_map_actions/*.tsx` – mirror their logic (capability gating, properties queries for iteration counts/zone limits, order support, payload shapes).
- Produces: page at `/map`. Phone: map fills the screen; a glass `ModeSwitcher` capsule (only supported modes: Rooms, Zones, Go to; hidden entirely if none) floats at the top; a glass action bar floats above the tab bar with the mode's controls: Rooms → "Clean N rooms", iteration stepper if supported, order toggle if supported, Clear; Zones → "Add zone" (up to the capability's max), "Clean N zones", iteration stepper, Clear; Go to → tap sets the target, "Go". `MapToolbar` (fit-to-view, back to home) top right. Desktop: same controls, action bar bottom centre, map uses the full content area.
- While the robot is not in a state that allows the action, or a mutation is pending, the start button is disabled (same rule as old code).

- [ ] **Step 1:** Tests first (engine mocked): no segmentation capability → no Rooms mode; zero supported modes → no ModeSwitcher; selecting 2 segments enables "Clean 2 rooms" and sends the same payload as the old `SegmentActions`; pending mutation disables the button and a second click sends nothing; zone count capped at the capability maximum; Go to sends map coordinates of the target structure.
- [ ] **Step 2:** Run, see failures. **Step 3:** Implement. **Step 4:** Browser check against the mock robot at 390×844 and 1440×900, dark and light: each mode start-to-finish, robot state changes; screenshots to `local/shots/livemap-*.png`.
- [ ] **Step 5:** All commands green. Commit `feat(ui): Live map with room, zone and go-to actions`.

### Task 3: Map editing

**Files:**
- Create: `frontend-next/src/map/EditMapPage.tsx`, `map/edit/{EditModeSwitcher,SegmentEditActions,RestrictionActions,AnnotationActions,UnsavedChangesSheet}.tsx` (+ css modules)
- Modify: `frontend-next/src/routes.tsx` (route `/map/edit`), `frontend-next/src/pages/MorePage.tsx` (entry "Edit map" when any edit capability is supported; replaces the classic link for the old map-management edit entries it covers)
- Test: `frontend-next/src/map/edit/__tests__/*.test.tsx`

**Interfaces:**
- Consumes: `InteractiveMap`, `MapEngine` (Task 1); components; `@api` hooks used by the old `frontend/src/map/EditMap.tsx`, `EditMapPage.tsx` and `actions/edit_map_actions/*.tsx` – mirror their logic: segment rename / join / split (`MapSegmentRename/Edit` capabilities), material where supported, virtual restrictions (walls, no-go, no-mop per `CombinedVirtualRestrictionsCapability` properties), map annotations (thresholds, curtains, ramps per `MapAnnotationsCapability`), and the help text entry.
- Produces: page at `/map/edit` with `EditModeSwitcher` (Rooms / Restrictions / Annotations – only supported ones), action bar per mode, Save button for restrictions/annotations that stays disabled until something changed, `UnsavedChangesSheet` on navigation away with unsaved changes (Discard / Stay).
- Rename uses a `Sheet` with a text input; split draws the reused `CuttingLineClientStructure`; join needs exactly two selected rooms.

- [ ] **Step 1:** Tests first (engine mocked): only supported modes shown; join enabled only with exactly 2 selected segments; rename sends the trimmed name and rejects empty; Save disabled until a restriction is added/moved/removed and sends the same payload shape as the old code; leaving with unsaved changes opens the sheet, "Stay" keeps the structures.
- [ ] **Step 2:** Run, see failures. **Step 3:** Implement. **Step 4:** Browser check against the mock robot at 390×844 and 1440×900: add a no-go zone and a wall, save, reload → they are there; rename a room; screenshots to `local/shots/editmap-*.png`.
- [ ] **Step 5:** All commands green. Commit `feat(ui): Map editing in the new UI`.

### Task 4: Obstacle images and wiring

**Files:**
- Create: `frontend-next/src/map/ObstacleSheet.tsx` (+ css module)
- Modify: `frontend-next/src/map/LiveMapPage.tsx`, `frontend-next/src/pages/MorePage.tsx`/placeholders that still link to the classic live map
- Test: `frontend-next/src/map/__tests__/ObstacleSheet.test.tsx`

**Interfaces:**
- Consumes: `"tap-structure"` events for the obstacle structure (Task 1), `Sheet`, `ObstacleImagesCapability` via `@api`. The old `frontend/src/components/ObstacleImage.tsx` builds the image URL from the constant `valetudoAPIBaseURL` (`./api/v2`), which is wrong under `/next/` – build the URL from `valetudoAPI.defaults.baseURL` instead.
- Produces: tapping an obstacle opens `ObstacleSheet` with label, confidence and, if the capability is supported and enabled, the image (loading and error states).

- [ ] **Step 1:** Tests first: without the capability the sheet shows label only; image URL starts with the axios base URL; image error shows "Image not available".
- [ ] **Step 2:** Implement, wire, browser check (mock robot provides obstacles), all commands green.
- [ ] **Step 3:** Commit `feat(ui): Obstacle details on the new map`.

### Task 5: Stage verification (orchestrator)

- [ ] Full command suite from a clean state; bundle size; MUI grep.
- [ ] Browser check at 390×844, 320×640, 1440×900, 1920×1080, light and dark, incl. reduced transparency/motion emulation.
- [ ] armv7 build, deploy to the S5 with backup + md5, try rooms/zones/go-to there only with the owner's go-ahead for actually moving the robot (otherwise verify up to the enabled start button).
- [ ] Report to the owner with screenshots.
