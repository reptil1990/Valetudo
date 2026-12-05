# Glass Frontend – Design

Date: 2026-12-05
Status: draft, awaiting approval

## Intent

The current web UI is the stock MUI look with only the font changed. It works, but feels dated.
The owner of this fork wants a modern UI that is "done properly": a new frontend in an Apple
Liquid-Glass-inspired style whose home screen is a tile dashboard, on phone and desktop.

This is a personal fork (Mova V50 at work, Roborock S5 at home as test robot). Upstream does not
accept contributions, so nothing here needs to be upstreamable.

## Goals

- A new frontend that replaces everything the user sees: every page, every component, navigation.
- Visual language "glass tiles" (mockup B, see References): semi-transparent tiles with a light
  edge, capsule-shaped buttons, colourful blurred background, large rounded corners.
- Home screen is a dashboard of tiles: running state with Pause/Stop/Dock, mode, fan speed, map,
  dock state, next timer.
- Phone: map is a small tile that opens full screen when tapped. Navigation is a floating bar at
  the bottom (Home, Rooms, Drive, More).
- Desktop: map is the large tile on the left and stays directly usable; the other tiles sit next
  to it. Navigation is a narrow glass rail on the left.
- Light and dark mode, following the device setting, with a manual override (as today).
- Feature parity with the old frontend. The old frontend is not removed: both UIs ship
  permanently and the user chooses which one is the default (see stage 5).
- UI language stays English.

## Non-goals

- No changes to the backend API or the robot implementations for the sake of the UI.
- No translation / i18n framework.
- No new robot features as part of this project (the gyro input mode is ported, not extended).
- No native app; it stays a web app / PWA served by Valetudo.

## Anti-goals

- A half-finished new UI that leaves the user without a function they had before. The old
  frontend stays reachable until parity is reached.
- A look that is only a re-coloured MUI. MUI is not used in the new frontend.
- Noticeably sluggish behaviour on a phone. Blur effects must be limited to a few large surfaces;
  if the map view stutters, the glass effect is reduced there first.

## Constraints

- Runs inside the Valetudo binary on the robot (S5: armv7, 42 MiB heap, binary ~34 MB). The built
  frontend is embedded via `pkg` assets. Bundle size matters: the current build is ~2.3 MB; the
  new one must not be significantly larger while both are shipped side by side.
- Must work in a plain-HTTP context too. HTTPS is only required for the gyro input mode.
- Upstream changes to the robot/backend side must stay mergeable. UI changes upstream will not
  flow in automatically any more; this is accepted.
- Organisation privacy rule: no work-network IPs/hostnames in committed files.

## Approaches considered

1. **Restyle the existing frontend in stages** (keep MUI, central theme, new home page, new
   navigation, then the map). Fastest, upstream UI changes keep merging. Rejected by the owner:
   MUI limits shapes and spacing, the result would be a compromise.
2. **Re-colour only** (theme change, no layout change). Rejected: no dashboard.
3. **New frontend, reuse the invisible parts** – chosen. Everything visible is rewritten in a
   separate folder without MUI. Two parts are carried over because rewriting them only adds risk:
   - the robot connection layer (`frontend/src/api`, ~4,300 lines: client, hooks, types),
   - the map's computation logic (parsing map data, layer rendering worker, coordinate
     transforms, pan/zoom handling) from `frontend/src/map`.
   The map's appearance (colours, room shapes, markers, on-map buttons) is redesigned.
4. **Rewrite every line** including API layer and map maths. Rejected: weeks of extra work for
   an identical result with new bugs.

## Decided by the owner

- Style: glass tiles (mockup B). Reference: Apple Liquid Glass.
- Home screen: tile dashboard (concept 2 of four shown).
- Approach 3: new frontend, API layer and map computation reused.
- Old frontend stays permanently as a selectable alternative; which UI is the default is an
  option. Consequence accepted: MUI stays in the binary (~2.4 MB) and the old UI keeps
  receiving upstream UI changes via merges.
- "Rooms" is its own page (new compared to the old UI, an agreed exception to "no new features"):
  a list of all rooms with checkboxes and one start button ("Clean 2 rooms"), plus iteration
  count and custom order where the robot's segmentation capability supports them. It uses the
  existing MapSegmentationCapability API only. Hidden on robots without segment support.
  Renaming/splitting/joining rooms stays in map editing.

## Calls made by the designer (correct me if wrong)

- **Stack:** React 19 + TypeScript (required to reuse the API layer), TanStack Query, React Router
  – all already in use. Styling with plain CSS (CSS Modules + CSS custom properties for the
  design tokens), no UI library. Icons as inline SVG.
- **Location:** new workspace folder `frontend-next/` with its own build. Shared code (API layer,
  map computation) is moved into a place both frontends import from, rather than copied, so a
  backend API change is fixed once.
- **Build tool:** Vite for the new frontend (fast, small config). The old frontend keeps its
  webpack build untouched.
- **Coexistence:** through stages 1–4 the old UI stays at `/` and the new UI lives at `/next/`.
  The old menu gets one entry "New UI (preview)" pointing there. In the new UI, destinations not
  yet rebuilt link to their page in the old UI. Provisioning and the welcome dialog are handled
  by the old UI until stage 4. Only stage 5 moves the new UI to `/`. (Revised after review:
  switching `/` after stage 1 would have left `/` without map actions, timers and provisioning.)
- **Stage-1 map tile:** a view-only map (pan/zoom, robot position, path, rooms) built from the
  extracted map computation without MUI. Tapping "Open map" leads to the old UI's live map for
  segment/zone/go-to actions until stage 2 replaces it. This means the split of the map code into
  computation and appearance starts in stage 1 for the read-only path. MUI is never bundled into
  the new frontend, not even temporarily.
- **Bundle budget:** the new frontend alone must stay at or below the old one's build size
  (currently ~2.4 MB on disk). While both ship side by side the total may be up to twice that;
  there is no hard flash limit on the test robot (hundreds of MB free). Heavy optional parts
  (camera stream via jsmpeg, markdown rendering for help/changelog) are loaded on demand.
- **Missing capabilities:** a tile whose capability the robot lacks is not rendered and the grid
  reflows; no disabled placeholders. The dock tile shows only what the API reports generically
  (dock status and attached dock components) and is hidden on robots without a dock (e.g. the S5).
- **Navigation destinations:** phone tab bar has four: Home, Rooms, Drive, More. The desktop rail
  has room for six: Home, Rooms, Drive, Timers, Consumables, More. Everything else is under More.
- **Component set** (built once, used everywhere): Tile, Capsule button, Segmented control,
  Switch, Slider, Select sheet, Dialog/Sheet, List row, Toast, Tab bar / Nav rail, Skeleton.
- **Typography:** system font stack (SF on Apple devices, Segoe UI on Windows, Roboto on Android)
  instead of shipping IBM Plex – fits the look and saves bundle size.
- **Accessibility floor:** text contrast on glass at least 4.5:1, honour "reduce transparency"
  and "reduce motion" device settings, touch targets at least 44 px.

## Stages

Each stage ends with a build that can be installed on the S5 and tested.

1. **Foundation + Home.** Workspace, build, shared API layer, design tokens, component set,
   app shell with navigation (phone tab bar, desktop rail), home dashboard with all tiles.
   The map tile embeds the existing map rendering unchanged for now.
2. **Map.** Redesigned live map (colours, markers, on-map controls as glass capsules), full-screen
   map on phone, segment/zone/go-to actions, map editing (rename, split, join, virtual
   restrictions), obstacle images.
3. **Robot pages.** Rooms list, manual control incl. gyro, consumables, quirks, total statistics,
   all robot option pages.
4. **Valetudo pages.** Timers, updater, log, system information, connectivity (Wi-Fi, MQTT, NTP,
   auth), help/about, provisioning page, welcome dialog.
5. **UI choice.** Both UIs stay in the product permanently (owner decision, 2026-12-05: some
   people may prefer the old UI). A setting selects which UI is served at `/`; the other one
   stays reachable at a fixed address and each UI links to the other. README updated.
   Designer's call, to be confirmed when stage 5 is planned: the setting is stored in the
   Valetudo config on the robot (`webserver.defaultUi: "classic" | "glass"`, default `classic`
   until the new UI has parity), so it applies to every device; it is editable in both UIs'
   options. Fixed addresses: `/classic/` and `/next/`.

## Left to the builder

- Exact tile sizes, spacing scale, blur radii and colour values (tokens), guided by mockup B.
- Folder layout inside `frontend-next/`.
- How the shared code is physically arranged (workspace package vs. path alias).
- Which map files count as "computation" vs. "appearance" file by file.
- Test approach for components (the old frontend has no UI tests).

## Verification

- Every stage: lint + type check + production build, then manual run against the mock robot and
  the S5 on phone and desktop width, light and dark.
- Stage 5 only after a page-by-page parity checklist against the old menu structure is complete.

## References

- Mockups (not committed): `.superpowers/brainstorm/1251-1796500499/content/`
  `kachel-dashboard-varianten.html` (chosen: B), `liquid-glass-v2.html`, `grunddesigns.html`.
