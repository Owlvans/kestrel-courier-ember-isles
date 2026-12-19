# Kestrel Courier — Ember Isles Flight

A golden-hour island courier flight game for the make.fun
`best-flight-game-20261219-1200` bounty. You fly the Kestrel, a cream-and-amber
prop courier, around a volcanic archipelago at sunset: thread courier rings,
drop a medicine crate into a village, mark a rescue beacon in a squall — then
bring her home and grease the landing.

Canvas 2D, ES modules, no libraries, no network, no external fonts or assets.
All scenery, aircraft, instruments and sound are generated in code.

## Play

```sh
node serve.ts          # then open http://localhost:8080
```

Or open `game/index.html` through any static file server.

## Missions

1. **Ring Run** — fly through six courier rings in order (dead-centre passes
   pay double), then land back at Kestrel Cay.
2. **Island Delivery** — drop the cargo crate (SPACE) into the amber zone at
   Saffron Village; accuracy is scored, then land at home.
3. **Beacon Rescue** — overfly the burning beacon on Gull Rock low and slow,
   then race home against the clock and the weather.
4. **Free Flight** — take off from runway 09 and explore; refuel on the strip.

Every mission ends with a debrief manifest: score, time, fuel, damage,
touchdown rating and a star rating. Fuel is limited, damage is real, and a
scored landing is only finished once the aircraft stops.

## Controls

| Key | Action |
| --- | --- |
| W / S | Throttle up / down |
| ↑ / ↓ | Pitch |
| ← / → or A / D | Bank (bank-to-turn); mouse also steers |
| F | Flaps (3 stages: lower stall speed, more drag) |
| G | Landing gear |
| SPACE | Drop cargo (Mission 2) |
| C | Cockpit / chase camera |
| P / ESC | Pause |
| R | Restart mission |
| M | Mute |
| H | Pilot handbook |

## Flight model

Throttle and pitch trade energy: climb bleeds speed, dives build it. Below
~52 kt (less with flaps) the wing stalls, the nose drops and the warning
sounds — recover with power and a gentle nose. Bank turns the aircraft,
tighter when slow. Gear and flaps add drag. Wind gusts push you off line,
harder on later missions. Touchdowns are judged like a check ride — BUTTER,
FIRM, HARD, BELLY LANDING, DITCHED or CRASH — from sink rate, speed, gear
state, runway alignment and surface, each with its reason.

## Layout

- `game/index.html` — page shell
- `game/src/config.js` — palette, tuning, projection math
- `game/src/input.js` — keyboard + mouse
- `game/src/flight-model.js` — physics, stall, touchdown judging
- `game/src/world-terrain.js` — the Ember Isles, runway, rings, scenery data
- `game/src/render-sky.js` — sky, sea, islands, runway, rings, weather
- `game/src/render-aircraft.js` — chase-view Kestrel + cockpit shell
- `game/src/instruments.js` — lit six-pack gauges, throttle quadrant, lamps
- `game/src/missions.js` — mission definitions, objectives, scoring
- `game/src/audio-synth.js` — WebAudio engine/wind/event synthesis
- `game/src/hud.js` — HUD tapes, objective marker, title + debrief screens
- `game/src/shots.js` — deterministic `?shot=cover|cockpit|delivery|storm` scenes
- `game/src/main.js` — game loop and wiring
- `main.ts` — hands `game/` + `screenshots/` to `/output` with `dossier.json`
- `serve.ts` — local static server for development

## Screenshots

`?shot=cover`, `?shot=cockpit`, `?shot=delivery` and `?shot=storm` park the
live game at composed moments (fixed clock, silent) for the four dossier
screenshots in `screenshots/`.
