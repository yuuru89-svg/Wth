# Life RPG (Phase 1: foundation, Phase 2: time and calendar)

2D top-down Life RPG built with Phaser 3. Phase 1 = movement, camera, town map, collisions, mobile controls.
Phase 2 = game clock, calendar, day periods, sleeping, activity time costs, HUD and menu.

## Controls

| Action | Phone | Desktop |
|---|---|---|
| Move | on-screen joystick (bottom-left) | WASD / arrow keys |
| Run (hold) | RUN button (bottom-right) | Shift |
| Rest (toggle) | menu > Rest | R |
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
- **Daytime / evening:** choose a nap of 1, 2 or 4 hours. Naps skip time and restore energy but never cross
  midnight, so they can't start a new day (options that would are greyed out as "too late").
- **Night (21:00-05:59):** "Sleep" skips to the next 06:00 and restores energy. If you go to bed before midnight you
  wake up on the next date; after midnight you wake up at 06:00 on the same date (it already changed at midnight).

## Energy, running and resting (`Energy.js`, `Rest.js`, values in `ENERGY` / `SLEEP` in config.js)

There is ONE energy value (`systems.energy`). The HUD bar, running, resting and sleeping all read and change it.
The bar is drawn in the HUD panel (top-left) and redraws on every change, so it always shows the real value.

| State | Effect on energy | Default value |
|---|---|---|
| Running | drains | 6 per real second (about 17 s from full) |
| Walking | no change (no drain, no regeneration) | |
| Standing still | slow regeneration | 24 per game hour (about 0.5 per real second) |
| Resting | faster regeneration | 72 per game hour (3x standing) |
| Nap | fast restore | 120 per game hour |
| Night sleep | fast restore | 150 per game hour |

- Recovery rates are per **game** hour, so standing, resting and sleeping can be compared directly. One game hour is
  50 real seconds. Drain is per **real** second because it only happens while you play.
- **Running** needs Shift or the RUN button, a movement direction, and energy. Speed is 176 px/s against 110 walking
  (`PLAYER.RUN_SPEED`). Holding run while standing still costs nothing.
- **Exhaustion:** at 0 energy running is locked and the player walks. It stays locked until energy is back to
  `RUN_RESUME_AT` (10), so run and walk don't flicker at zero. The RUN button turns grey while locked.
- **Nothing regenerates while running**, and nothing changes while a menu has paused the clock (`Game.update` passes
  0 time to energy while the clock is paused).
- **Resting:** menu > Rest or the R key. The player stands still, the clock keeps running (resting takes game time) and
  energy regenerates at the rest rate. It ends when you move, when energy is full, or when you sleep. Refused if energy
  is already full.
- Joystick and RUN button each track their own finger, so they work together. A touch that starts on one never
  affects the other, and releasing a finger always releases its control.

## Lighting (`Lighting.js`, `DayLight.js`, `LIGHTING` in config.js)

One rectangle covering the map is drawn above the world with the MULTIPLY blend mode. No tile or sprite is changed, and
the HUD and controls (a separate scene) are never tinted. The overlay colour comes from keyframes in
`LIGHTING.KEYFRAMES`, blended smoothly by the exact game time (it moves with every frame of the clock, not in steps):

| Time | Look |
|---|---|
| 22:30 - 05:00 | deep dark blue |
| 05:00 - 07:00 | dawn, blending to morning |
| 07:00 - 11:59 | soft, slightly warm morning |
| 12:00 - 16:59 | plain daylight (white overlay is hidden: original art, no cost) |
| 17:00 - 19:00 | golden, then warm orange |
| 19:00 - 22:30 | orange fading through dusk to night, steadily darker |

- It reads `time.minuteOfDayExact` every frame, so it follows the clock by itself, including after sleeping and activity
  skips. The shown colour glides to a new target in about a second (`SMOOTHING_PER_SEC`) instead of snapping.
- At night a soft warm light pool follows the player (`LIGHTING.GLOW`) so the character and nearby ground stay easy to
  see. It fades in as the world gets darker and is invisible in daylight.
- To change the mood, edit the colours in `KEYFRAMES`; to disable lighting, set them all to `0xffffff`.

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
│   │   ├── Energy.js                 THE energy value: running drain, recovery rates, exhaustion
│   │   ├── Rest.js                   resting state (menu / R key)
│   │   ├── DayLight.js               time -> overlay colour curve (pure maths)
│   │   ├── Lighting.js               the world overlay + night light pool (Phaser)
│   │   ├── MenuManager.js            open menus -> pause clock + lock input
│   │   ├── GameSystems.js            creates and wires everything (game.systems)
│   │   ├── Emitter.js                tiny event emitter
│   │   └── Movement.js               keyboard + joystick -> direction (ignores input while a menu is open)
│   ├── data/activities.js            activity table
│   └── ui/  Hud.js (clock + energy bar)  GameMenu.js  widgets.js  VirtualJoystick.js  RunButton.js  fatal.js
├── assets/  characters/ tiles/ maps/ fonts/ (Press Start 2P, SIL OFL)
├── tests/time.test.mjs               node tests/time.test.mjs
└── tools/   generate_assets.py (art + map)   make_flat.py (flat build for phone uploads)
```

## Editing the map
`assets/maps/town.json` opens in [Tiled](https://www.mapeditor.org/). Layers: `ground`, `objects`, `above`, `spawns`.
Any tile with the custom property `collides = true` is solid.
