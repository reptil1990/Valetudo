# Glass Frontend – Stage 3 (Robot pages) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** All robot-related pages exist in the new UI: Rooms, Drive (manual control incl. gyro, camera), Consumables, Statistics, Robot options, System options and Quirks – so these no longer link into the classic UI.

**Architecture:** Task 1 adds every route with a placeholder page file and a small set of form building blocks. Tasks 2–4 then each fill in their own page files in parallel worktrees without touching shared files. All robot data and commands go through the shared `@api` hooks; behaviour mirrors the old pages.

**Tech Stack:** as stages 1–2.

**Spec:** `docs/superpowers/specs/2026-12-05-glass-frontend-design.md` (stage 3; "Rooms" page definition under "Decided by the owner")

**Execution mode:** orchestrator reviews; implementers are Opus 5.5 subagents; Tasks 2–4 in parallel.

## Global Constraints

- No `@mui/*`, no `@emotion/*` in `frontend-next` (dependency or bundle).
- UI text in English. Comments only where the "why" is not obvious.
- Feature parity with the old page each task names: same capability gating, same API calls and payloads, same value ranges and option lists. No extra features except the Rooms page (spec).
- Desktop uses the full viewport width: settings and lists flow into multiple columns of tiles (`repeat(auto-fill, minmax(320px, 1fr))`), never a single centered column.
- Text contrast ≥ 4.5:1, touch targets ≥ 44 px, reduced transparency/motion honoured, nothing overflows at 320 px.
- Do not modify `frontend/` or `backend/` unless a task lists it. `du -sb frontend-next/build` ≤ 2,400,000 (the camera player `jsmpeg` must be loaded on demand, not in the main chunk).
- Plain `npm ci`; never commit `local/`, `My Robot/`, `.superpowers/`, `.claude/`. Commits not pushed, each ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Each task ends green on lint, ts-check, test, build of `frontend-next`; test output pristine; MUI grep on the build empty.

## Review Focus

1. **Capability missing:** a page or setting whose capability the robot lacks is not offered (nav item, More entry, tile) – no dead ends. → every task's tests.
2. **Setting write fails:** the control returns to the robot's actual value and an error toast appears (shared hooks raise it); no control stuck in a pending state. → Task 1 (building blocks) and Task 4 tests.
3. **Manual control safety:** leaving the Drive page, hiding the tab, or losing focus stops movement and (as the old page does) disables manual control only where the old page does; releasing the gyro hold button stops immediately. → Task 3 tests.
4. **Consumable reset by accident:** resetting asks for confirmation. → Task 2 tests.
5. **Rooms page with many rooms / long names / no rooms:** list scrolls, names truncate, empty state explains that the robot has no rooms yet. → Task 2 tests.

---

### Task 1: Routes, More page structure and form building blocks

**Files:**
- Create: `frontend-next/src/components/{PageHeader,SettingRow,SelectSheet,Slider,TextField,ConfirmSheet,Stepper}.tsx` (+ css modules, exported from `components/index.ts`, shown in the component gallery)
- Create placeholder page files (each exports a component rendering `PageHeader` + "Coming soon" + `ClassicLink`): `frontend-next/src/robot/{RoomsPage,DrivePage,CameraPage,ConsumablesPage,StatisticsPage,RobotOptionsPage,SystemOptionsPage,QuirksPage}.tsx`
- Modify: `frontend-next/src/routes.tsx` (routes `/rooms`, `/drive`, `/camera`, `/consumables`, `/statistics`, `/options/robot`, `/options/robot/system`, `/options/robot/quirks` → those files; remove the old placeholder wiring for these), `src/shell/navItems.ts`, `src/pages/MorePage.tsx` (grouped sections "Robot", "Map", "Options", "Valetudo"; entries for the new routes with the same capability gating as the old menu in `frontend/src/components/ValetudoAppBar.tsx`; everything not rebuilt yet stays a `ClassicLink`)
- Test: `frontend-next/src/components/__tests__/*.test.tsx`, `src/pages/__tests__/MorePage.test.tsx`

**Interfaces (produced):**
- `PageHeader({title, subtitle?, back?: boolean, actions?})`
- `SettingRow({label, description?, control, disabled?})` – label left, control right, wraps on narrow screens.
- `SelectSheet<T extends string>({open, onClose, title, options: {value: T, label: string, description?: string}[], value, onSelect})`
- `Slider({min, max, step?, value, onChange, onCommit, disabled?, label})` – `onCommit` fires on release (mirror `frontend/src/hooks/useCommittingSlider.ts`).
- `TextField({label, value, onChange, type?, error?, disabled?})`
- `ConfirmSheet({open, title, body, confirmLabel, destructive?, onConfirm, onCancel})`
- `Stepper({value, min, max, onChange, format?})`
- Hook `useToggleSetting(query, mutation)` in `frontend-next/src/robot/useToggleSetting.ts`: returns `{checked, disabled, onChange}` where the switch shows the server value, is disabled while loading or mutating, and reverts on error.

- [ ] Tests first: Slider fires `onCommit` once on release with the final value; ConfirmSheet calls `onConfirm` only on the confirm button; SelectSheet marks the current value and calls `onSelect`; `useToggleSetting` reverts to the server value when the mutation rejects; MorePage hides entries for unsupported capabilities and renders in-app links for the new routes.
- [ ] Implement, add to gallery, all commands green.
- [ ] Commit `feat(ui): Routes and form building blocks for robot pages`.

### Task 2: Rooms, Consumables and Statistics

**Files:** replace contents of `frontend-next/src/robot/{RoomsPage,ConsumablesPage,StatisticsPage}.tsx`; new files only under `frontend-next/src/robot/{rooms,consumables,statistics}/`; tests next to them.

**Interfaces (consumed):** components incl. Task 1's; `useCapabilitiesSupported`; `@api` hooks used by the old `frontend/src/robot/Consumables.tsx`, `TotalStatistics.tsx`, and for Rooms the segment hooks used by `frontend/src/map/actions/live_map_actions/SegmentActions.tsx` plus `useSegmentsQuery` and the segmentation properties query.

**Behaviour:**
- **Rooms:** list of all rooms (name, or "Room <id>" when unnamed) with a checkbox each, tap order numbered when the capability supports custom order, iteration `Stepper` when supported (1…max from properties), one primary button "Clean N rooms" / "Select rooms" (disabled when none selected, the robot is busy by the old rule, or a mutation is pending), "Show on map" link to `/map`. Empty state: "This robot has not reported any rooms yet." Payload identical to the live map's room action.
- **Consumables:** one tile per consumable with remaining value (time or percent as the old page formats it) and a progress bar; "Reset" asks via `ConfirmSheet`.
- **Statistics:** total statistics as tiles (same values and formatting as the old page; the old page's achievements section is ported as a simple grid of earned/unearned badges with their titles).

- [ ] Tests first: Review Focus 4 and 5; payload equality for room cleaning with 2 rooms, 2 iterations, custom order; busy state disables start; reset sends the same payload as the old page after confirmation only.
- [ ] Implement, browser check against the mock robot (and the segment fixture for Rooms) at 390 and 1440 px, dark and light; screenshots `local/shots/stage3-t2-*.png`.
- [ ] Commit `feat(ui): Rooms, consumables and statistics pages`.

### Task 3: Drive (manual control incl. gyro) and Camera

**Files:** replace contents of `frontend-next/src/robot/{DrivePage,CameraPage}.tsx`; new files only under `frontend-next/src/robot/{drive,camera}/`; tests next to them.

**Interfaces (consumed):** components; `@api` hooks/functions used by the old `frontend/src/robot/ManualControl.tsx` and `Duststream.tsx`; MUI-free logic to reuse via `@classic`: `robot/manual_control/{VirtualController.tsx,MovementSampler.tsx,useKonamiCode.ts}` if they import no MUI (check), otherwise reimplement the same logic; `GyroInput.tsx`, `DPadInput.tsx`, `ControllerVisual.tsx`, `KeyboardInput.tsx`, `InputModeToggle.tsx` are MUI-coupled – port their behaviour exactly (constants in `GyroInput.tsx`: MAX_TILT 25, DEADZONE 4, MAX_ANGLE 120, UPDATE_INTERVAL_MS 100; hold-to-drive dead-man button; neutral position taken on press; portrait only; HTTPS / permission / no-sensor messages).

**Behaviour:**
- **Drive:** "Enable manual control" switch (high-resolution capability preferred, standard capability fallback with the same thresholds as the old page), input mode `SegmentedControl` Joystick / D-Pad / Keyboard / Gyro, own glass joystick (pointer events, no library), D-Pad, keyboard (WASD/arrows as the old page), gyro. Movement commands sampled every 250 ms with the old queueing behaviour. Camera stream shown above the controls when duststreaming is enabled (same condition as the old page).
- **Camera:** the old "Camera" page equivalent; `jsmpeg` loaded with a dynamic `import()`. Note: the old `Duststream.tsx` builds its stream URL from the constant `valetudoAPIBaseURL`, which is wrong under `/next/` – derive it from `valetudoAPI.defaults.baseURL`.
- Add `jsmpeg` to `frontend-next/package.json` with the exact version the old frontend pins (this is the only allowed dependency change in this wave).

- [ ] Tests first: Review Focus 3; gyro maths table test (tilt → velocity/angle incl. dead zone and clamping); standard-capability fallback sends `forward` for velocity > 0.3; controls disabled until manual control is enabled; unsupported → Drive not offered.
- [ ] Implement, browser check against the mock robot (inject `deviceorientation` events for gyro; `localhost` is a secure context) at 390 and 1440 px; screenshots `local/shots/stage3-t3-*.png`.
- [ ] Commit `feat(ui): Drive and camera pages`.

### Task 4: Robot options, System options and Quirks

**Files:** replace contents of `frontend-next/src/robot/{RobotOptionsPage,SystemOptionsPage,QuirksPage}.tsx`; new files only under `frontend-next/src/robot/options/`; tests next to them.

**Interfaces (consumed):** components incl. `SettingRow`, `SelectSheet`, `Slider`, `ConfirmSheet`, `useToggleSetting`; `@api` hooks used by the old `frontend/src/robot/RobotOptions.tsx` (1,348 lines: every capability-gated toggle/select/slider/trigger there, grouped as the old page groups them), `frontend/src/robot/capabilities/{Speaker,VoicePackManagement,DoNotDisturb,Quirks,SystemRobotOptions}.tsx`.

**Behaviour:** one tile per group, one `SettingRow` per setting; toggles via `Switch`, enumerations via `SelectSheet`, ranges via `Slider`, one-shot triggers via `CapsuleButton` (with `ConfirmSheet` where the old page confirms). Quirks: one row per quirk with title, description and a `SelectSheet` of its options. Do-not-disturb with start/end time inputs in local time (same conversion as the old page). Voice pack management form as the old page.

- [ ] Tests first: Review Focus 1 and 2; a data-driven test that every capability handled in the old `RobotOptions.tsx` has a row in the new page when supported and none when unsupported (list the capabilities in the test); quirk select sends `{id, value}` as the old page; DND time conversion round-trip.
- [ ] Implement, browser check against the mock robot at 390, 1440 and 1920 px (multi-column on desktop); screenshots `local/shots/stage3-t4-*.png`.
- [ ] Commit `feat(ui): Robot options, system options and quirks pages`.

### Task 5: Stage verification (orchestrator)

- [ ] Merge the three branches, full suite, bundle size, MUI grep.
- [ ] Browser check incl. the gyro page over HTTPS on the S5 (permission flow is only testable on a real phone – ask the owner to try it).
- [ ] armv7 build, deploy to S5 with backup + md5; no robot movement without asking the owner first.
- [ ] Report with screenshots.
