# Life RPG (Phase 1: foundation, Phase 2: time and calendar)

2D top-down Life RPG built with Phaser 3. Phase 1 = movement, camera, town map, collisions, mobile controls.
Phase 2 = game clock, calendar, day periods, sleeping, activity time costs, HUD and menu.

## Controls

| Action | Phone | Desktop |
|---|---|---|
| Move | on-screen joystick (bottom-left) | WASD / arrow keys |
| Menu (pauses the clock) | hamburger button (top-right) | M or Esc |
| Fullscreen | square button (top-right) | same button |

## Run locally

```bash
cd life-rpg
python3 -m http.server 8000      # then open http://localhost:8000
```
Add `?debug=1` to the URL for an FPS/position overlay (also exposes `window.__game` for testing).

Run the logic tests (needs only Node 22+): `node tests/time.test.mjs`

## Deploy to GitHub Pages

Push the contents of this folder (so `index.html` is at the repo root) and enable
Settings > Pages > Deploy from a branch > `main` / `/ (root)`.
On a phone, where folders cannot be uploaded, use the flat version: `python3 tools/make_flat.py`
creates `../life-rpg-flat` (+ zip) with every file in one folder.

## How the time system works

All game time comes from ONE object, `TimeSystem` (`src/systems/TimeSystem.js`), reachable from any scene as
`this.game.systems.time`. Internally time is a single number (game milliseconds since 00:00 of Year 1, Month 1,
Day 1); clock, period and date are derived from it, so they can never disagree.

- **Speed:** 24 game hours = 20 real minutes, so 1 real second = 1.2 game minutes. Change it with
  `TIME.REAL_MINUTES_PER_DAY` in `src/config.js`.
- **Start:** 06:00, Day 1, Month 1, Year 1.
- **Driven by:** `Game.update()` calls `time.update(delta)` once per frame. A single frame can never add more than
  1 real second (`MAX_FRAME_DELTA_MS`), so lag spikes or tab switches cannot skip time.
- **Pausing:** the clock runs only while NO pause *reason* is active. Menus, sleeping and activities each pause under
  their own reason, so they cannot un-pause each other. Pausing only stops the clock: player, physics and animations
  are untouched. While a menu is open, movement keys and the joystick are ignored.
- **Skipping time:** other systems call `time.advanceMinutes(n, source)`. It works even while paused.
- **Events** (`time.on(name, fn)`): `minutechange`, `periodchange`, `daychange` (once per midnight crossed, even in a
  long skip), `monthchange`, `yearchange`, `skip`, `pause`, `resume`. Future systems (hunger, NPC schedules, rent)
  should subscribe to these instead of polling.
- **Read now:** `time.now` gives `{time:'06:00', hour, minute, period, date:{day, month, monthName, year}}`.

### Day periods (`DAY_PERIODS` in config.js)
Morning 06:00-11:59, Afternoon 12:00-16:59, Evening 17:00-20:59, Night 21:00-05:59.

### Calendar (`CALENDAR` in config.js, logic in `Calendar.js`)
6 months x 28 days = 168 days per year. The date changes at midnight. Month names default to "Month 1" ... "Month 6";
put custom names in `CALENDAR.MONTH_NAMES` (or call `calendar.setMonthNames([...])`) and the HUD uses them.

### Sleeping (`Sleep.js`, values in `SLEEP` / `ENERGY` in config.js)
- **Daytime / evening:** choose a nap of 1, 2 or 4 hours. Naps skip time and restore a little energy but never cross
  midnight, so they can't start a new day (options that would are greyed out as "too late").
- **Night (21:00-05:59):** "Sleep" skips to the next 06:00 and restores energy. If you go to bed before midnight you
  wake up on the next date; after midnight you wake up at 06:00 on the same date (it already changed at midnight).
- Energy is a PLACEHOLDER (`Energy.js`, starts at 60/100, nothing drains it yet). Recovery rates are config values.

### Activities (`ActivityTime.js`, durations in `src/data/activities.js`)
Each activity states its own cost; nothing is hardcoded in the clock.

**To add a new activity**, add one line to `src/data/activities.js`:
```js
washing: { id: 'washing', name: 'Washing', durationMinutes: 20 },
```
It immediately appears in the menu's test list. A real minigame uses the three calls:
```js
const { activities } = this.game.systems;
const session = activities.start('washing');   // clock pauses for the minigame
// ... player plays the minigame ...
activities.complete(session);                   // adds exactly 20 game minutes, clock resumes
// or activities.cancel(session) if they quit: adds nothing
```
Time can't be counted twice: the clock is paused during the session (so real seconds spent in the minigame add nothing),
a session can finish only once, and only one session can be active at a time. `start('x', { minutes: 45 })` overrides the
table duration for one run. `activities.runInstant('x')` = start + complete in one call.

## Project layout

```
life-rpg/
├── index.html, style.css, README.md, .nojekyll
├── lib/phaser.min.js                 Phaser 3.90 (vendored)
├── src/
│   ├── main.js, config.js            Phaser config; ALL tunable numbers (speed, time, calendar, sleep, ...)
│   ├── scenes/   Boot.js  Game.js  UI.js
│   ├── entities/ Player.js
│   ├── systems/                      (pure logic, no Phaser: unit-tested)
│   │   ├── TimeSystem.js             THE clock: pause reasons, skipping, events
│   │   ├── Calendar.js               date math, month names
│   │   ├── DayPeriods.js             period lookup from the config table
│   │   ├── Sleep.js                  nap / night-sleep rules
│   │   ├── ActivityTime.js           activity sessions and time costs
│   │   ├── Energy.js                 placeholder energy value
│   │   ├── MenuManager.js            open menus -> pause clock + lock input
│   │   ├── GameSystems.js            creates and wires everything (game.systems)
│   │   ├── Emitter.js                tiny event emitter
│   │   └── Movement.js               keyboard + joystick -> direction (ignores input while a menu is open)
│   ├── data/activities.js            activity table
│   └── ui/  Hud.js  GameMenu.js  widgets.js  VirtualJoystick.js  fatal.js
├── assets/  characters/ tiles/ maps/ fonts/ (Press Start 2P, SIL OFL)
├── tests/time.test.mjs               node tests/time.test.mjs
└── tools/   generate_assets.py (art + map)   make_flat.py (flat build for phone uploads)
```

## Editing the map
`assets/maps/town.json` opens in [Tiled](https://www.mapeditor.org/). Layers: `ground`, `objects`, `above`, `spawns`.
Any tile with the custom property `collides = true` is solid.
