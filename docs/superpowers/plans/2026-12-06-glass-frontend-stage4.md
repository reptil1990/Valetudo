# Glass Frontend – Stage 4 (Valetudo pages) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every remaining page and dialog of the old UI exists in the new UI, so the new UI no longer needs a single link into the classic UI (parity for stage 5).

**Architecture:** Task 1 adds all routes with placeholder page files, a few shared building blocks and fixes parked from stage 3. Tasks 2–6 then fill in their own files in parallel worktrees. Data and commands only through the shared `@api` hooks; behaviour mirrors the old pages.

**Tech Stack:** as stages 1–3.

**Spec:** `docs/superpowers/specs/2026-12-05-glass-frontend-design.md` (stage 4)

**Execution mode:** orchestrator reviews; implementers are Opus 5.5 subagents; Tasks 2–6 in parallel.

## Global Constraints

- No `@mui/*`, no `@emotion/*` in `frontend-next` (dependency or bundle).
- UI text in English; labels and help texts taken verbatim from the old pages. Comments only where the "why" is not obvious.
- Feature parity with the old page each task names: same capability/feature gating, same API calls and payloads, same validation rules. Not ported on purpose (joke/easter-egg content): `options/ValetudoActivation.tsx`, `valetudo/Analytics.tsx`, April-fools behaviour, Konami code.
- Desktop uses the full viewport width: settings flow into multiple columns of tiles (`repeat(auto-fill, minmax(320px, 1fr))`).
- Text contrast ≥ 4.5:1, touch targets ≥ 44 px, reduced transparency/motion honoured, nothing overflows at 320 px.
- Passwords and keys are never rendered in clear text unless the user toggles visibility; they are not logged.
- Do not modify `frontend/` or `backend/` unless a task lists it. `du -sb frontend-next/build` ≤ 2,400,000; `react-markdown` (+ `remark-gfm`, `rehype-raw`) only in lazily loaded chunks; main chunk stays below 500 kB (no Vite warning).
- Plain `npm ci`; never commit `local/`, `My Robot/`, `.superpowers/`, `.claude/`. Commits not pushed, each ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Each task ends green on lint, ts-check, test, build of `frontend-next`; test output pristine; MUI grep on the build empty.

## Review Focus

1. **Wrong input in connectivity forms** (empty host, port out of range, malformed MQTT topic prefix, password required when auth is switched on): Save is disabled or the field shows the old page's error; nothing invalid is sent. → Task 3 tests.
2. **Locking yourself out:** enabling HTTP basic auth or changing Wi-Fi asks for confirmation with the old page's warning text. → Task 3 tests.
3. **Updater states:** every updater state of the API (idle, approval pending, downloading, applying, error, no update, disabled) renders something sensible and only the allowed action is offered; "robot must be docked" errors are shown. → Task 4 tests.
4. **Timers across time zones:** timers are stored in UTC and shown in local time exactly like the old page (weekday shifts across midnight included). → Task 2 tests.
5. **Unprovisioned robot / first run:** opening the new UI on a robot without Wi-Fi shows the provisioning page instead of a broken dashboard; the welcome dialog appears once and can be dismissed permanently. → Task 6 tests.

---

### Task 1: Routes, placeholders, shared pieces and parked fixes

**Files:**
- Create placeholder page files (default export with final name, `PageHeader` + "Coming soon" + `ClassicLink`): `frontend-next/src/valetudo/{TimersPage,UpdaterPage,LogPage,SystemInformationPage,ValetudoOptionsPage,HelpPage,AboutPage}.tsx`, `frontend-next/src/connectivity/{ConnectivityPage,WifiPage,MqttPage,NtpPage,NetworkAdvertisementPage,AuthPage}.tsx`, `frontend-next/src/mapoptions/{MapOptionsPage,RobotCoveragePage,SpectatorMapPage}.tsx`, `frontend-next/src/provisioning/ProvisioningPage.tsx`
- Create: `frontend-next/src/components/{Markdown,KeyValueList,PasswordField,InfoBox}.tsx` (+ css, tests, gallery entries). `Markdown` lazy-loads `react-markdown` + `remark-gfm` + `rehype-raw` (add them to `frontend-next/package.json` with the old frontend's exact versions).
- Modify: `frontend-next/src/routes.tsx` (lazy routes: `/timers`, `/updater`, `/log`, `/system`, `/options/valetudo`, `/help`, `/about`, `/options/connectivity`, `/options/connectivity/{wifi,mqtt,ntp,networkadvertisement,auth}`, `/options/map`, `/options/map/coverage`, `/options/map/spectator`, `/provisioning`), `src/pages/MorePage.tsx` (all entries become in-app links with the old menu's gating; "Back to classic UI" stays), `src/shell/navItems.ts` if needed, delete now-unused `src/pages/PlaceholderPage.tsx` usage for timers.
- Parked fixes: `/options/robot/quirks` on a robot without `QuirksCapability` shows "This robot has no quirks." instead of an error; `/map/edit` without any edit capability shows a `PageHeader` "Edit map" and the text "This robot does not support map editing."
- Test: next to the files; update `src/shell/__tests__/AppShell.test.tsx` and `src/pages/__tests__/MorePage.test.tsx`.

**Interfaces (produced):**
- `Markdown({children: string})` – renders GitHub-flavoured markdown incl. the raw HTML the old help texts use; links open in a new tab with `rel="noopener"`.
- `KeyValueList({items: {label: string, value: ReactNode}[]})`
- `PasswordField({label, value, onChange, error?, disabled?})` – visibility toggle button, `autocomplete="off"`.
- `InfoBox({variant: "info" | "warning" | "error", title?, children})`

- [ ] Tests first; implement; gallery; all commands green; browser check of every new route's placeholder at 390 and 1440 px.
- [ ] Commit `feat(ui): Routes and shared pieces for Valetudo pages`.

### Task 2: Timers

**Files:** `frontend-next/src/valetudo/TimersPage.tsx` + new files under `frontend-next/src/valetudo/timers/`.
**Mirror:** `frontend/src/valetudo/timers/*` (Timers, TimerCard, TimerEditDialog, ActionControls, PreActionControls, TimerUtils, types). `TimerUtils.ts`/`types.ts` may be imported via `@classic` if MUI-free.
**Behaviour:** list of timers as tiles (label, local time, weekdays, action summary, enabled switch, edit, delete with `ConfirmSheet`, "Run now" as the old card offers); "Add timer"; editor in a `Sheet` (label, weekdays, time, action type incl. full cleanup / segment cleanup with room selection and iterations / the other actions and pre-actions the timer properties API reports, exactly as old). UTC ↔ local conversion as old. The home dashboard's `TimerTile` links to `/timers` in-app.
- [ ] Tests first (Review Focus 4; add/edit/delete payloads equal to old; validation: at least one weekday; segment action requires ≥ 1 room), implement, browser check, commit `feat(ui): Timers page`.

### Task 3: Connectivity (Wi-Fi, MQTT, NTP, network advertisement, auth)

**Files:** `frontend-next/src/connectivity/*.tsx` (the six page files) + new files under `frontend-next/src/connectivity/**`.
**Mirror:** `frontend/src/options/connectivity/{ConnectivityOptions,WifiConnectivityPage,MQTTConnectivityPage,NTPConnectivityPage,NetworkAdvertisementSettingsPage,AuthSettingsPage}.tsx` – every field, validation rule, status display, help text and the "changes need a restart"/warning notices.
**Behaviour:** overview page with one tile per area (status summary + link); each page: tiles with `SettingRow`s, a sticky Save bar that is enabled only when the form is dirty and valid, Reset to loaded values. MQTT: structure the 824-line page into sections (connection, authentication incl. client certificate fields, identity, interfaces Homie/Home Assistant, customizations, optional exposable capabilities) as old. Wi-Fi: status, scan results list where supported, SSID/password form with the old confirmation.
- [ ] Tests first (Review Focus 1 and 2; payload equality per page; dirty/valid gating), implement, browser check against the mock robot (which of these it supports, state which were unit-tested only), commit `feat(ui): Connectivity pages`.

### Task 4: Updater, Log, System information, Valetudo options, Help, About

**Files:** `frontend-next/src/valetudo/{UpdaterPage,LogPage,SystemInformationPage,ValetudoOptionsPage,HelpPage,AboutPage}.tsx` + new files under `frontend-next/src/valetudo/{updater,log,system,options,help,about}/`.
**Mirror:** `frontend/src/valetudo/{Updater,Log,SystemInformation,Help,About}.tsx`, `frontend/src/components/LogViewer.tsx`, `frontend/src/options/ValetudoOptions.tsx` (without the activation/analytics/April-fools parts), help text from `frontend/src/valetudo/res/HelpText.ts` (import via `@classic` if it has no MUI import).
**Behaviour:** Updater: state machine UI as old (check, changelog via `Markdown`, download, apply with confirmation, progress, errors, provider selection where old offers it). Log: level select, filter, auto-refresh, monospace viewer with level colours, virtualised or capped as old. System information: tiles for host, runtime, robot, Valetudo incl. memory/CPU bars, refresh. Valetudo options: as old (theme setting lives here too – reuse the existing `useTheme`). About: version, commit, licence/credits as old; states that this is an unofficial fork (same wording as the README notice).
- [ ] Tests first (Review Focus 3; log filter; options payloads), implement, browser check, commit `feat(ui): Updater, log, system information, options, help and about pages`.

### Task 5: Map options, coverage and spectator map, request-payload dialog

**Files:** `frontend-next/src/mapoptions/*.tsx` + new files under `frontend-next/src/mapoptions/**`; `frontend-next/src/map/live/**` and `frontend-next/src/robot/rooms/**` only for the payload dialog trigger; new `frontend-next/src/components/IntegrationHelpSheet.tsx`.
**Mirror:** `frontend/src/options/MapManagement.tsx`, `MapManagementOptionsRouter.tsx`, `frontend/src/map/{RobotCoverageMapPage,RobotCoverageMap,SpectatorMapPage}.tsx`, `frontend/src/components/IntegrationHelpDialog.tsx`.
**Behaviour:** Map options: persistent map toggle, mapping pass trigger, map reset (with confirmation), pending map change handling, links to Edit map / coverage / spectator – each gated by capability as old. Coverage map: the old path-coverage rendering on `InteractiveMap` (use the engine; additive engine changes allowed and listed). Spectator map: full-screen map without controls (+ camera overlay if the old page has it). `IntegrationHelpSheet`: the old "long-press the start button to see the request" feature for room, zone and go-to actions (live map and Rooms page): long-press (and a small "API" icon button for mouse users) opens a sheet showing the REST endpoint, the JSON payload and the MQTT topic/payload exactly as the old dialog, with copy buttons.
- [ ] Tests first (gating; reset needs confirmation; payload text equals what the start button would send), implement, browser check, commit `feat(ui): Map options, coverage and spectator maps, integration help`.

### Task 6: Events, provisioning and welcome dialog

**Files:** `frontend-next/src/shell/**` (events button + sheet in the shell, provisioning redirect), new `frontend-next/src/events/**`, `frontend-next/src/provisioning/ProvisioningPage.tsx` + `provisioning/**`, new `frontend-next/src/shell/WelcomeSheet.tsx`.
**Mirror:** `frontend/src/components/{ValetudoEvents,ValetudoEventControls,WelcomeDialog}.tsx`, `frontend/src/ProvisioningPage.tsx`, `frontend/src/RouterChoice.tsx`/`MainApp.tsx` (how the old app decides between provisioning and the main app and when it shows the welcome dialog).
**Behaviour:** a bell button with unprocessed-event count (phone: floating glass button top right on every page; desktop: in the NavRail above "More") opening a `Sheet` with the events list and the per-event actions as old (dismiss, confirm/reject pending map change, etc.). Provisioning: when the robot reports it is not provisioned (same check as old), the app renders only `ProvisioningPage` (Wi-Fi scan/select, password, submit, the old page's hints) without the shell navigation. Welcome sheet: shown under the same condition as old (`oobe.welcomeDialogDismissed` false), "Hide" and "Do not show again" as old, same text.
- [ ] Tests first (Review Focus 5; event count badge; each event type's actions send the old payloads), implement, browser check, commit `feat(ui): Events, provisioning and welcome sheet`.

### Task 7: Stage verification (orchestrator)

- [ ] Merge all branches, cleanup task if shared tests went stale, full suite, bundle sizes, MUI grep.
- [ ] Parity checklist: every entry of the old menu (`frontend/src/components/ValetudoAppBar.tsx`) and every old route has a working counterpart; `grep -rn "ClassicLink\|classicUrl" frontend-next/src` shows only "Back to classic UI".
- [ ] Browser check on the mock robot and the S5 (read-only on the S5: no Wi-Fi/MQTT/auth changes, no update, no map reset without asking the owner first).
- [ ] armv7 build, deploy to S5 with backup + md5. Report with screenshots.
