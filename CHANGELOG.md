# Changelog of this fork

This file lists what this unofficial fork changes on top of upstream Valetudo.
Fork versions are named after the upstream version they are based on, plus `-rN`.

For upstream's own changes see the [upstream releases](https://github.com/Hypfer/Valetudo/releases).

## Unreleased

Based on upstream 2026.10.0. On `master`, not published as a release yet.

### Added – the "Glass" user interface

A second, completely new web interface in a glass-tile look. It is built from scratch without a UI library, reuses the classic interface's robot connection layer and map computation, and is shipped next to the classic interface in the same binary.

**Home**
- Dashboard of tiles: robot state with Start / Pause / Stop / Dock, battery, current statistics, fan speed, water usage, operation mode, dock state, next timer and the map.
- Tiles for things the robot cannot do are not shown; the grid closes up.
- A tile that fails to load shows "Couldn't load" with a retry instead of taking the page down.

**Map**
- Live map with pan and zoom, new room colours for light and dark, robot and charger markers.
- Room cleaning (tap rooms, order numbers, iterations), zone cleaning and go-to.
- Map editing: rename, join and split rooms, floor material, virtual walls, no-go and no-mop zones, thresholds / curtains / ramps where the robot supports them. Leaving with unsaved changes asks first – also via the navigation bar and the browser's back button.
- Obstacle details with image where available, robot coverage map, spectator map.
- Map options: persistent map, mapping pass, map reset with confirmation.

**Robot**
- Rooms page: a list of rooms to tick and one start button, without using the map.
- Drive: joystick, D-pad, keyboard and gyro control, with an explicit stop when the control is released, the tab is hidden, the window loses focus or the page is left.
- Camera, consumables (reset only after confirmation), statistics and achievements.
- Robot options, system options (speaker, voice packs, do not disturb) and quirks.

**Valetudo**
- Timers with editor; times are stored in UTC and shown in local time as in the classic interface.
- Connectivity: Wi-Fi, MQTT, NTP, network advertisement, HTTP basic auth. Stored secrets stay out of the page until you ask to see them.
- Updater, log viewer, system information, Valetudo options, help, about.
- Events (bell with counter), provisioning page for robots without Wi-Fi, welcome sheet.

**Throughout**
- Phone: floating tab bar. Desktop: navigation rail and layouts that use the full window width.
- Light and dark theme, following the device or set manually.
- Honours the device settings for reduced transparency and reduced motion.
- Integration help: long-press a start button, or use the "API" button, to see the REST request and the MQTT topic and payload behind it, with copy buttons.
- Pages are loaded on demand; the Glass interface adds about 1.2 MB to the binary.

### Added – choosing the interface

- New setting *Default user interface* (Classic / Glass) under Valetudo options in both interfaces. It is stored on the robot (`webserver.defaultUi`) and applies to every device. Default: Classic.
- Fixed addresses that always work: `/classic/` and `/next/`. `/` opens the selected default.
- REST: `GET` / `PUT /api/v2/valetudo/config/interfaces/http/ui`.

### Changed

- The classic interface's menu entry for the new interface is now called "New UI".
- `util/generate_https_cert.ps1`: certificates without a hostname now carry the reserved name `valetudo.invalid`, because Windows rejects DNS name constraints on certificates without any DNS name.

### Not ported to the Glass interface on purpose

- Upstream's joke pages and effects (Analytics, Activation, April Fools', Konami code).

### Known limitations

- Verified on a Roborock S5 and against the mock robot. Not yet verified on a real robot: camera stream, obstacle images, dock and mop settings, operation mode.
- The map still uses the classic pixel rendering and structure icons.
- Saving virtual walls snaps existing walls to the map grid and to 5° steps – behaviour inherited from the classic interface.
- If the browser's "forward" is blocked by the unsaved-changes question, later history entries are dropped.
- Hand-editing `webserver.defaultUi` in the config file to an invalid value makes Valetudo reset the whole config to defaults (a `.backup` copy is kept) – the same as for any other invalid config value.

## 2026.10.0-r2 – 2026-12-05

- **Updater:** fetches releases from this fork instead of upstream.
- **CI:** the release workflow may upload assets in forks.

## 2026.10.0-r1 – 2026-12-05

First version of this fork, based on upstream 2026.10.0.

- **Mova V50 Ultra:** "Fan Speed Turbo" quirk.
- **Webserver:** optional HTTPS server next to plain HTTP (`webserver.https`), with `util/generate_https_cert.ps1` to create a name-constrained local CA and a robot certificate.
- **Manual control:** "Gyro" input mode – hold the button and tilt the phone to drive (requires HTTPS).
- **Removed:** the "AI Assistant" easter egg.
- **Docs:** README marks the repository as an unofficial fork.
