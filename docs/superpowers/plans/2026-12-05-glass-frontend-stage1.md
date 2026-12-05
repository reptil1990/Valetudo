# Glass Frontend – Stage 1 (Foundation + Home) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new, MUI-free frontend reachable at `/next/` with glass design system, app shell with navigation, and the tile dashboard home screen incl. a view-only map tile.

**Architecture:** New npm workspace `frontend-next/` built with Vite. It imports the robot connection layer and the map computation directly from the old frontend's source (`frontend/src/api`, parts of `frontend/src/map`) through path aliases – no copies. The backend serves its build at `/next/` next to the old UI at `/`.

**Tech Stack:** React 19, TypeScript, Vite, TanStack Query 5, React Router 7 (HashRouter), notistack 3 (headless, custom toast), CSS Modules + CSS custom properties, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-05-glass-frontend-design.md` (read it first)

**Execution mode (decided by the owner):** the main session orchestrates and reviews only. Each task is implemented by a fresh subagent on Opus 5.5.

## Global Constraints

- No `@mui/*`, no `@emotion/*` in `frontend-next` – not as dependency, not in the bundle. `npm ls` and a bundle grep verify this.
- UI text in English. Code comments only where the "why" is not obvious.
- Old frontend keeps working unchanged at `/`; the only allowed edits there are listed per task.
- New frontend build output: `frontend-next/build/`. Total size on disk must be ≤ 2.4 MB.
- Text contrast on glass ≥ 4.5:1; touch targets ≥ 44 px; honour `prefers-reduced-transparency` and `prefers-reduced-motion`.
- Must work over plain HTTP.
- Install with plain `npm ci` / `npm install` – never `--ignore-scripts` (the root `postinstall` runs patch-package; skipping it breaks the armv7 binary).
- No work-network IPs or hostnames in any committed file.
- Commit style follows the repo (`feat(ui): …`, `chore(build): …`). End every commit message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Work on branch `glass-frontend`, do not push.
- Each task ends green on: `npm run lint --workspace=frontend-next`, `npm run ts-check --workspace=frontend-next`, `npm run test --workspace=frontend-next`, `npm run build --workspace=frontend-next`, plus `npm run ts-check --workspace=frontend` when old files were touched.

## Review Focus

1. **Robot lacks a capability** (the S5 has no operation mode presets, no dock): the tile is absent and the grid has no hole. → Task 5 tests.
2. **API unreachable or returns 500:** tiles show an inline error state with a retry, the shell and navigation stay usable, no blank page. → Task 5 tests.
3. **No real map yet** (`metaData.defaultMap === true`, fresh robot): map tile shows "No map yet" instead of an empty canvas. → Task 4 tests.
4. **Narrow phone (320 px wide) and very long status text** (error message from the robot): nothing overflows horizontally, text wraps or truncates with ellipsis. → Task 5 tests (render at 320 px, assert no element wider than viewport) and orchestrator browser check.
5. **Stored theme value is garbage** (`localStorage["palette-mode"]` = anything but `light`/`dark`): falls back to the device setting, no crash. → Task 3 tests.

---

### Task 1: Workspace, build and serving at `/next/`

**Files:**
- Create: `frontend-next/package.json`, `frontend-next/vite.config.ts`, `frontend-next/tsconfig.json`, `frontend-next/index.html`, `frontend-next/.eslintrc.json` (+ `.automated.eslintrc.json` mirroring the old frontend's setup), `frontend-next/src/main.tsx`, `frontend-next/src/vite-env.d.ts`
- Modify: `package.json` (workspaces += `frontend-next`; `build`, `lint_all`, `ts-check_all` include it), `backend/package.json` (`pkg.assets` += `../frontend-next/build`), `backend/lib/webserver/WebServer.js` (static mount), `.github/workflows/release.yml`, `.github/workflows/nodejs.yml` and `manual_build.yml` if they build the frontend (add the new build step right after the old frontend's), `frontend/src/components/ValetudoAppBar.tsx` (one menu entry), `.gitignore` if `build/` is not already covered
- Test: `backend/test/lib/webserver/NextFrontendMount_test.js`

**Interfaces:**
- Produces: workspace scripts `build`, `lint`, `ts-check`, `test` (vitest run), `dev` (vite). Vite config: `base: "/next/"`, `build.outDir: "build"`, aliases `@api` → `../frontend/src/api`, `@classic` → `../frontend/src`. `index.html` contains `<base href="/">` so that the shared API layer's relative `./api/v2` resolves to `/api/v2`.
- Produces: backend serves `frontend-next/build` under `/next` (registered before the old `express.static`), `/next` redirects to `/next/`.
- Produces: old UI menu entry `{kind: "MenuEntry"… title: "New UI (preview)"}` as a plain link to `/next/` (placed directly above "General Help").

- [ ] **Step 1:** Write `NextFrontendMount_test.js` (node:test, like the other backend tests): builds an express app with the same mount helper the WebServer uses, pointing at a temp dir containing `index.html`; asserts `GET /next/` → 200 with that html and `GET /next` → redirect to `/next/`. To make this testable, extract the mount into `backend/lib/webserver/middlewares/` or a small exported function `mountNextFrontend(app, buildDir)`.
- [ ] **Step 2:** Run `npm test --workspace=backend`; expect the new test to fail (function missing).
- [ ] **Step 3:** Implement `mountNextFrontend(app: express.Application, buildDir: string): void` and call it in `WebServer.js` with `path.join(__dirname, "../../..", "frontend-next/build")`. A missing build dir must not throw (dev setups).
- [ ] **Step 4:** Scaffold the workspace. `src/main.tsx` renders a single heading "Valetudo – New UI" for now. Pin exact dependency versions; reuse the versions the old frontend pins for react, react-dom, react-router-dom, @tanstack/react-query, axios, notistack, reconnecting-eventsource, semaphore, zustand, typescript.
- [ ] **Step 5:** Wire root scripts, pkg assets, workflows, menu entry.
- [ ] **Step 6:** Verify: `npm install` (root), all Global-Constraints commands green, `npm test --workspace=backend` green; `npm ls @mui/material --workspace=frontend-next` shows nothing.
- [ ] **Step 7:** Commit `chore(build): Add frontend-next workspace served at /next/`.

### Task 2: Design tokens and component set

**Files:**
- Create: `frontend-next/src/design/tokens.css`, `frontend-next/src/design/global.css`, `frontend-next/src/components/{Tile,CapsuleButton,SegmentedControl,Switch,Chip,Skeleton,Sheet,Toast,Icon}.tsx` each with `*.module.css`, `frontend-next/src/components/index.ts`, `frontend-next/src/pages/ComponentGallery.tsx`
- Test: `frontend-next/src/components/__tests__/*.test.tsx`, `frontend-next/vitest.setup.ts`

**Interfaces:**
- Produces tokens as CSS custom properties on `:root[data-theme="light"|"dark"]`: `--bg`, `--bg-blob-1..3`, `--glass-fill`, `--glass-border`, `--glass-highlight`, `--glass-shadow`, `--text`, `--text-muted`, `--accent`, `--accent-contrast`, `--ok`, `--warn`, `--danger`, `--radius-tile` (20px), `--radius-pill` (999px), `--blur` (16px), spacing scale `--sp-1..6` (4/8/12/16/24/32 px). Visual reference: card "B · Glas-Kacheln" in `.superpowers/brainstorm/1251-1796500499/content/kachel-dashboard-varianten.html` (dark) – derive the light theme from `liquid-glass-v2.html` ("Startseite · hell").
- Under `@media (prefers-reduced-transparency: reduce)` glass surfaces become opaque (`--blur: 0`, solid fill); under `prefers-reduced-motion` no transitions.
- Produces components (all accept `className`):
  - `Tile({title?, icon?, span?: 1|2, onClick?, state?: "ready"|"loading"|"error", onRetry?, children})` – `error` renders "Couldn't load" + Retry button; `loading` renders `Skeleton`; with `onClick` it is a `<button>`.
  - `CapsuleButton({variant?: "primary"|"glass", size?: "md"|"lg", icon?, disabled?, loading?, onClick, children})`
  - `SegmentedControl<T extends string>({options: {value: T, label: string}[], value: T, onChange: (v: T) => void, disabled?})`
  - `Switch({checked, onChange, disabled?, label})`
  - `Chip({selected?, onClick?, disabled?, children})`
  - `Skeleton({height})`
  - `Sheet({open, onClose, title, children})` – bottom sheet on phone, centered dialog ≥ 750 px; closes on Escape and backdrop click; focus is trapped.
  - `Toast` – content component for notistack (`variant`: default/success/error/info).
  - `Icon({name, size?})` – inline SVG set: home, rooms, drive, more, timer, consumables, play, pause, stop, dock, battery, fan, water, mode, map, expand, retry, close, sun, moon.

- [ ] **Step 1:** Add vitest + @testing-library/react + jsdom, `vitest.setup.ts`.
- [ ] **Step 2:** Write tests first: Tile error state shows "Couldn't load" and calls `onRetry`; Tile with `onClick` is a button reachable by keyboard; SegmentedControl calls `onChange` with the clicked value and marks the active option `aria-pressed`/`aria-checked`; Switch toggles via click and Space; CapsuleButton `loading` is disabled and does not fire `onClick`; Sheet closes on Escape, renders nothing when `open=false`.
- [ ] **Step 3:** Run tests, expect failures.
- [ ] **Step 4:** Implement tokens, global styles (system font stack, colourful blurred background blobs), components.
- [ ] **Step 5:** `ComponentGallery` page listing every component in every state (temporarily rendered by `main.tsx`; Task 3 moves it to route `/_components`).
- [ ] **Step 6:** All Global-Constraints commands green. Commit `feat(ui): Glass design tokens and component set`.

### Task 3: App shell, theme mode and navigation

**Files:**
- Create: `frontend-next/src/App.tsx`, `src/shell/{AppShell,TabBar,NavRail,ThemeProvider,CapabilitiesProvider,ClassicLink}.tsx` (+ css modules), `src/shell/useIsDesktop.ts`, `src/pages/{HomePage,RoomsPage,DrivePage,MorePage,PlaceholderPage}.tsx`, `src/routes.tsx`
- Modify: `frontend-next/src/main.tsx`
- Test: `src/shell/__tests__/*.test.tsx`

**Interfaces:**
- Consumes: components from Task 2; `@api` hooks `useCapabilitiesQuery`/equivalent and `Capability` enum (see `frontend/src/CapabilitiesProvider.tsx` for how the old UI does it – reimplement without MUI).
- Produces: `useTheme(): {mode: "light"|"dark", setting: "light"|"dark"|"auto", setSetting(s)}`; persists in `localStorage["palette-mode"]` (same key as the old UI; value absent or invalid = auto). Sets `data-theme` on `<html>`.
- Produces: `useCapabilitiesSupported(...caps: Capability[]): boolean[]` (same contract as the old one).
- Produces: `classicUrl(hashPath: string): string` → `/#${hashPath}` and `<ClassicLink to="/robot/consumables">` for destinations not rebuilt yet.
- Produces: `useIsDesktop(): boolean` (viewport ≥ 750 px, the old UI's `sm` breakpoint).
- Routes (HashRouter): `/` Home, `/rooms`, `/drive`, `/more`, `/_components`. Phone: floating `TabBar` with Home, Rooms, Drive, More. Desktop: `NavRail` with Home, Rooms, Drive, Timers, Consumables, More. Rooms is hidden when `MapSegmentationCapability` is unsupported; Drive when neither manual-control capability is supported. In stage 1 Rooms, Drive, Timers, Consumables render `PlaceholderPage` ("This page is coming soon") with a `ClassicLink` to the matching old page (`/`, `/robot/manual_control`, `/valetudo/timers`, `/robot/consumables`). `MorePage` lists links to all old menu destinations (read them from `frontend/src/components/ValetudoAppBar.tsx`), the theme setting (SegmentedControl Auto/Light/Dark) and "Back to classic UI".
- Providers in `App`: QueryClientProvider, SnackbarProvider (maxSnack 3, autoHideDuration 5000, `Components` mapped to `Toast`), ThemeProvider, CapabilitiesProvider. A top-level error boundary renders a glass tile "Something went wrong" + reload button.

- [ ] **Step 1:** Tests first: invalid `palette-mode` value → setting `auto`, mode follows mocked `matchMedia`; setting persists; TabBar hides Rooms when capability unsupported; active route's tab has `aria-current="page"`; `classicUrl("/robot/consumables") === "/#/robot/consumables"`; capabilities query error → shell still renders navigation and an error tile.
- [ ] **Step 2:** Run, expect failures. **Step 3:** Implement. **Step 4:** All commands green.
- [ ] **Step 5:** Commit `feat(ui): App shell, theme mode and navigation for the new UI`.

### Task 4: View-only map

**Files:**
- Create: `frontend-next/src/map/MapView.tsx` (+ css module), `frontend-next/src/map/useMapRenderer.ts`
- Modify (old frontend, type-only change): `frontend/src/map/MapLayerManager.ts`, `MapLayerManagerUtils.ts`, `PathDrawer.ts` – replace `import {PaletteMode} from "@mui/material"` with a local `export type PaletteMode = "light" | "dark"` in `frontend/src/map/utils/types.ts` and import it from there, so these files no longer reference MUI.
- Test: `frontend-next/src/map/__tests__/MapView.test.tsx`

**Interfaces:**
- Consumes: `@api` `useRobotMapQuery`, `RawMapData`; from `@classic/map`: `MapLayerManager`, `PathDrawer`, `utils/touch_handling/TouchHandler`, `utils/helpers`, `utils/Canvas2DContextTrackingWrapper`. Study `frontend/src/map/BaseMap.tsx` for how these are driven (layer draw, path draw, pan/pinch/wheel transforms, HiDPI) and reproduce only the read-only path: floor/segment/wall layers, path, robot and charger position. No segment labels' interaction, no structures menu, no actions.
- Produces: `MapView({interactive?: boolean, className?})` – fills its container; `interactive=false` disables pan/zoom (used in the phone tile). States: loading (Skeleton), error (Tile-style retry), `rawMap.metaData.defaultMap === true` → centered text "No map yet". Robot/charger markers drawn in the new look (accent-coloured dot with halo; charger as rounded rectangle) using token colours read from CSS variables.
- Room colours: keep the old layer colours for now (stage 2 redesigns them).

- [ ] **Step 1:** Tests first (canvas mocked): default map → "No map yet"; query error → retry button calls `refetch`; with a fixture map (`backend/test/lib/robots/dreame/res/map/*.json` are parsed Valetudo maps – use a small one) the renderer hook is invoked with that map.
- [ ] **Step 2:** Run, expect failures. **Step 3:** Type change in the three old files; `npm run ts-check --workspace=frontend` green. **Step 4:** Implement hook + component; verify the web worker loads in the Vite build (`new Worker(new URL(...), import.meta.url)` inside the shared file must be picked up – if Vite does not bundle a worker referenced from outside its root, set `server.fs.allow` / adjust config, do not copy the file).
- [ ] **Step 5:** Temporarily show `MapView interactive` on `/_components` for review. All commands green; bundle contains no `@mui` string (`grep -r "@mui\|MuiButton" frontend-next/build` empty).
- [ ] **Step 6:** Commit `feat(ui): View-only map for the new UI`.

### Task 5: Home dashboard

**Files:**
- Create: `frontend-next/src/home/{HomePage,StatusTile,PresetTile,MapTile,DockTile,TimerTile,dashboard.module.css}.tsx`, `frontend-next/src/home/statusText.ts`
- Modify: `frontend-next/src/pages/HomePage.tsx` (re-export), routes if needed
- Test: `frontend-next/src/home/__tests__/*.test.tsx`

**Interfaces:**
- Consumes: Tile, CapsuleButton, Chip, Sheet, Skeleton, Icon (Task 2); `useCapabilitiesSupported`, `ClassicLink`, `useIsDesktop` (Task 3); `MapView` (Task 4); `@api` hooks – robot state attributes (status, battery, dock status, attachments), `useBasicControlMutation`, `usePresetSelectionsQuery`/`usePresetSelectionMutation`, `useRobotInformationQuery`, `useTimerInfoQuery`, `useCurrentStatisticsQuery`. Read `frontend/src/controls/*.tsx` for which hooks and state attributes the old home uses and mirror the logic, not the markup.
- Produces `statusText(status: StatusState, robotName: string): {headline: string, detail: string}` – e.g. `{headline: "Cleaning", detail: "Segment cleanup"}`; for `error` the detail is the robot's error message.
- Tiles:
  - `StatusTile` (span 2): robot name (from robot information; fall back to model name), headline/detail, battery level + charging flag, actions by state exactly as `frontend/src/controls/BasicControls.tsx` enables them (Start/Pause/Stop/Home). Primary action is the `primary` CapsuleButton. While a mutation is pending the pressed button shows `loading`.
  - `PresetTile({capability})` for fan speed, water usage, operation mode: shows current value; tap opens a `Sheet` with one `Chip` per preset; selecting sends the mutation and closes. Preset labels: reuse `frontend/src/presetUtils.tsx` naming logic if it is MUI-free, otherwise reimplement the label mapping.
  - `MapTile`: phone → span 2, fixed height 160 px, `MapView interactive={false}`, whole tile is a `ClassicLink` to `/` labelled "Open map". Desktop → large left column, `MapView interactive`, plus an "Open map" capsule linking to classic.
  - `DockTile`: only if the robot reports a dock status attribute or dock components; shows dock status text and one line per reported dock component with ok/missing.
  - `TimerTile`: next enabled timer as weekday + local time, "No timers" otherwise; links to classic timers page.
  - Current statistics (time, area) appear as a line inside `StatusTile` while the robot is not docked/idle and the capability exists.
- Layout: phone = 2-column grid, gap 8 px, page padding 12 px, bottom padding clears the TabBar. Desktop = map column (1.5fr) + two tile columns, as in the desktop mockup at the bottom of `kachel-dashboard-varianten.html`.
- Capability gating: an unsupported tile is not rendered at all.

- [ ] **Step 1:** Tests first, with `@api` hooks mocked:
  - S5-like capabilities (no operation mode, no dock) → no mode tile, no dock tile, grid children count matches rendered tiles.
  - status `cleaning` → primary button "Pause"; `docked` → "Start"; pressing calls the mutation with the matching action.
  - robot state query error → StatusTile shows "Couldn't load" + Retry, other tiles still render.
  - status `error` with a 200-character message → rendered text is truncated/wrapped, no child has `scrollWidth > clientWidth` at 320 px container width.
  - `statusText` table test for every `StatusState` value.
  - preset sheet: choosing "max" calls the mutation with that value and closes the sheet.
- [ ] **Step 2:** Run, expect failures. **Step 3:** Implement. **Step 4:** All commands green; `du -sb frontend-next/build` ≤ 2,400,000 bytes.
- [ ] **Step 5:** Commit `feat(ui): Tile dashboard home for the new UI`.

### Task 6: Stage verification (orchestrator, not delegated)

- [ ] Run every Global-Constraints command plus `npm test --workspace=backend` from a clean `npm ci`.
- [ ] Start the backend with the mock robot (`local/` config, `embedded:false`, port 18080) and check in a real browser at 390×844, 320×640 and 1440×900, light and dark: home, navigation, placeholder pages, More page, theme switch, classic links, "New UI (preview)" entry in the old menu, old UI unchanged.
- [ ] Emulate `prefers-reduced-transparency` and `prefers-reduced-motion`.
- [ ] Build armv7 (`build_openapi_schema` first), deploy to the S5 with backup + md5 check, verify `/` and `/next/` there, and check that the home matches the S5's capabilities (no mode tile, no dock tile).
- [ ] Report results to the owner with screenshots; only then merge `glass-frontend` into `master`.
