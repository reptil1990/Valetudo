> [!WARNING]
> **This is an unofficial fork of [Hypfer/Valetudo](https://github.com/Hypfer/Valetudo).**
> It is developed further with the help of [Claude](https://claude.ai) (Anthropic's AI assistant), mainly for personal use with a Mova V50 Ultra.
>
> This fork is not affiliated with or endorsed by the Valetudo project.
> Do **not** ask the upstream project or its community for support with this fork, and do not report bugs of this fork upstream.

## What this fork adds

### A second user interface: "Glass"

A completely new web UI in a glass-tile look, built from scratch without a UI library. It lives next to the classic UI and covers the same features.

- **Dashboard home:** tiles for the robot's state with Start / Pause / Stop / Dock, fan speed, water usage, mode, dock, next timer and the map, where rooms can be selected and cleaned directly (on phones the map tile only reacts to taps, so the page still scrolls). Tiles the robot does not support are simply not shown.
- **Map:** live map with room, zone and go-to actions, map editing (rename / join / split rooms, virtual walls, no-go and no-mop zones, annotations), coverage and spectator map.
- **Map look:** room labels as pills with name and area, a round robot marker with view direction, new charger marker, virtual walls with handles.
- **Rooms page:** tick the rooms to clean and start, without touching the map. Each room can be given a fixed map colour, stored on the robot.
- **Everything else:** manual control (joystick, D-pad, keyboard, gyro), camera, consumables, statistics, robot / system options, quirks, timers, connectivity (Wi-Fi, MQTT, NTP, network advertisement, auth), updater, log, system information, events, provisioning.
- **Integration help:** long-press a start button (or use the "API" button) to see the REST request and the MQTT topic and payload behind it.
- **Phone and desktop:** floating tab bar on phones, navigation rail and full-width layouts on desktop. Light and dark theme, following the device or set manually.

<img width="800" src="./assets/screenshots/glass/desktop-home-map-rooms.png" alt="Glass home on desktop with two rooms selected on the map panel" />

<img width="200" src="./assets/screenshots/glass/phone-home-map-rooms.png" alt="Home on a phone with two rooms selected on the map tile" /> <img width="200" src="./assets/screenshots/glass/phone-live-map-rooms.png" alt="Live map on a phone with two rooms selected" /> <img width="200" src="./assets/screenshots/glass/phone-rooms.png" alt="Rooms page with a custom room colour" /> <img width="200" src="./assets/screenshots/glass/phone-drive.png" alt="Manual control with the joystick" />

<img width="800" src="./assets/screenshots/glass/desktop-live-map.png" alt="Live map on desktop with two rooms selected" />

<img width="800" src="./assets/screenshots/glass/desktop-map-editor-mirrors-windows.png" alt="Map editor in Mirrors and windows mode: the area behind the line is marked for removal" />

<img width="800" src="./assets/screenshots/glass/desktop-home-light.png" alt="Glass home in the light theme" />

### Choosing the interface

Both interfaces are shipped in the same binary and talk to the same robot.

| Address | Interface |
|---|---|
| `http://<robot>/` | the default interface (classic unless changed) |
| `http://<robot>/classic/` | always the classic interface |
| `http://<robot>/next/` | always the Glass interface |

The default is set under *Options → Valetudo → Default user interface* in either interface and is stored on the robot, so it applies to every device. The classic interface remains the default until you change it.

### Mirrors and windows

Lidar looks through glass and into mirrors, which leaves ghost areas on the map. In the Glass interface's map editor (*Mirrors & windows*) you can put a line on a mirror, window or glass door. Everything that can then only be reached from the charger by crossing such a line is removed from the map, with an animated preview before saving.

- The lines are stored on the robot and the map is filtered in the backend, so the classic interface and the map published via MQTT are cleaned as well.
- This is a display filter. The robot's own map is not changed; the robot still believes the area exists.
- A line has to close the opening completely, otherwise nothing is removed (the editor says so).
- Lines are stored once, not per floor: with several maps, the lines of one map can cut another.

### Other changes

- **Updater:** The built-in updater fetches releases from this fork instead of upstream. The fork counts its own versions (e.g. `2026.11.0`), which do not match upstream's numbering.
- **Mova V50 Ultra:** Added the "Fan Speed Turbo" quirk (one-time higher suction power), already available upstream for the X40/L40/P10.
- **Webserver:** Optional HTTPS server (`webserver.https` in the config, disabled by default) running alongside plain HTTP. `util/generate_https_cert.ps1` creates a name-constrained local CA and a matching robot certificate.
- **Manual control:** "Gyro" input mode in both interfaces: hold the button and tilt the phone to drive. Requires HTTPS; the phone's orientation when pressing the button is the neutral position.
- **Removed:** the "AI Assistant" (ELIZA chatbot easter egg). The Glass interface also leaves out the upstream joke pages (Analytics, Activation).

See [CHANGELOG.md](./CHANGELOG.md) for the history of this fork.

### Known limitations of the Glass interface

- Tested on a Roborock S5 and against Valetudo's mock robot. Camera stream, obstacle images, dock and mop settings have not been verified on a real robot yet.
- The map keeps the classic pixel rendering. Room labels have a fixed on-screen size and overlap when zoomed far out, most noticeably on the small phone home map.
- Mirror / window lines and per-room colours have been tried against the mock robot only so far.
- New features added upstream to the classic interface do not appear in the Glass interface automatically.

Everything below is the original upstream README.

---

<div align="center">
    <img src="https://github.com/Hypfer/Valetudo/blob/master/assets/logo/valetudo_logo_with_name.svg" width="800" alt="valetudo">
    <p align="center"><h2>Free your vacuum from the cloud</h2></p>
</div>

Valetudo is a cloud replacement for vacuum robots enabling local-only operation. It is not a custom firmware.<br/>
Here's a diagram illustrating the core operation principle:

[<img src="https://github.com/Hypfer/valetudo/raw/master/docs/pages/general/img/operation_principle.png" height=450>](https://github.com/Hypfer/valetudo/raw/master/docs/pages/general/img/operation_principle.png)

You can think of it as a (quoting a user) "brain parasite" for the vendor firmware.

This comes with pro's and con's, with the main pro being that we get to benefit from the hundreds of thousands of hours of
R&D the vendors put into their firmwares, but without the cloud and account requirements.

As such, it protects your data through not sharing it with anyone by being fully local, saves you from in-app ads, upselling, sudden subscriptions
and all the other fun enshittification tactics and playbooks.

Valetudo aims to be a generic abstraction, providing a responsive webinterface that allows control of the robot.
It can be used on phones, tablets as well as your desktop computer.

To integrate with other systems, it provides a REST-interface with inbuilt Swagger UI as documentation.
Additionally, it integrates with Home Assistant and other smarthome systems using MQTT.

Being a generic abstraction, Valetudo won't be a "feature-complete" reimplementation of the vendor apps, as that would also
mean inheriting all of their technical debt.
It does however support everything you need to have a proper, modern, cloud-free robot vacuum.

While being published under the Apache-2.0 license and clearly being FOSS, the governance and development model Valetudo operates under
is to be understood as that of "Freeware with source available". It is evidently much more than that when it comes to the freedoms provided by true FOSS,
but it is not the FOSS that only knows "community-driven" you might be used to from corporate co-option and come to expect when you read "FOSS".

For more information, check out the [newcomer guide](https://valetudo.cloud/pages/general/newcomer-guide/),
the [getting started guide](https://valetudo.cloud/pages/general/getting-started/) 
and also the docs in general at [https://valetudo.cloud](https://valetudo.cloud)

There, you will find a list of [supported robots](https://valetudo.cloud/pages/general/supported-robots/).

If you're looking for something less opinionated that also achieves "cloud-free modern vacuum robot connected to home assistant", check out [Roborock Local Server](https://github.com/Python-roborock/local_roborock_server) by [Luke Lashley](https://github.com/Lash-L).

## Screenshots

### Phone/Mobile
<img width="360" src="https://github.com/user-attachments/assets/21b6cb92-43e8-4c49-b7f4-e15bedaab094" /> <img width="360" src="https://github.com/user-attachments/assets/e4b32931-1116-4d19-bece-e48746a89664" />

<img width="360" src="https://github.com/user-attachments/assets/4fdad83d-3df1-4d24-929b-004ce6b3bff0" /> <img width="360" src="https://github.com/user-attachments/assets/422d54c8-6546-4616-9cd6-c1239be78c32" />

### Tablet/Desktop

<img width="1024" src="https://github.com/user-attachments/assets/28e7dea0-db0a-482b-92ba-8e9774b2416f" />

<img width="1024" src="https://github.com/user-attachments/assets/f9217069-ee10-42f4-8897-0c90703201b7" />

<img width="1024" src="https://github.com/user-attachments/assets/d7281e75-32c7-4a1e-a10b-95aef3b06a78" />


## Valetudo is a garden
This project is the hobby of some random guy on the internet. There is no intent to commercialize it, grow it
or expand the target audience of it. In fact, there is intent to explicitly not do that.

Think of Valetudo as a privately-owned public garden. You can visit it any time for free and enjoy it.
You can spend time there, and you can bring an infinite amount of friends with you to enjoy it.
You can walk the pathways built there. You can sit on some patch of grass and maybe watch a Duck or something.
You can leave a tip in the tip jar at the entrance if you really enjoy it and want to support it flourish.

You can take inspiration from it and bring that home to your own garden, giving it a personal twist and adapting it as needed.
You can even make friendly suggestions if you have a really good idea that ties into the vision that is already there.

But, at the end of the day, you must understand that it is still privately-owned. You're on someone else's property
over which you have no power at all. You will have to show the necessary respect. And - most importantly - you need to
understand that letting you into this garden is a gift and should be treated as such.

If you don't like this garden because you don't like how it's structured, or you feel like it's missing something, or maybe
I choose the wrong flowers to plant over there that's fine. It's just not for you then. You can leave at any time.

There is simply no ground to stand on to demand change to the garden. It doesn't matter if it would attract more people
or if all the other gardens in town are doing something in a specific way. It doesn't matter if your idea of what gardens
even are differs.<br/>
This at the end of the day is simply private property with free public access as a gift to everyone.

When it comes to software development, _everyone_ has access to infinite plots of undeveloped land that they can claim at any time.
Therefore, a garden being build with a specific vision does not take away the ability for anyone else to build their own garden with a different vision.

## Further questions?

> [!IMPORTANT]  
> Before asking/joining/interacting, remember that you're entering a workshop that - fueled by naive optimism - was made partially accessible to the public under strict conditions.
>
> I hang out there in my free time, and, as any human, I'd like to spend my free time pleasantly and surrounded by people that understand and respect me.
> Contrary to e.g. your workplace, where tolerating is all that is expected of you, understanding cannot be made optional in such a space, as the economics that allow it to exist would otherwise not work out.
>
> In layman's terms, this means that you will be banned on _sigh_. (Not a typo)

1. [dust_announce - Very low frequency updates about Valetudo and Rooting](https://t.me/dust_announce)

2. [Valetudo Telegram group](https://t.me/+2MsKV8kILxJhNDAy)

3. [So you've been banned?](https://valetudo.cloud/pages/general/so-youve-been-banned/)

Any other mediums such as IRC, Matrix or Reddit are unofficial channels not connected to the project and might contain incorrect or outdated information.

The [Valetudo Premium Support System VPSS](https://github.com/Hypfer/HotlineValetudo) is available via [\+495021 / 9039940](tel:+4950219039940).<br/>
For privacy reasons, caller ID suppression via prefixing with `#31#` is advised, but you do you.

## Contributing

Make sure to familiarize yourself with the [./CONTRIBUTING.md](./CONTRIBUTING.md)

## Stars

[<img src="assets/misc/star-history.svg" alt="Stars">](https://en.wikipedia.org/wiki/Lists_of_stars)