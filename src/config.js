// Central place for tunable numbers. Nothing in here touches Phaser objects,
// so it can be imported by any scene, entity or system.

export const TILE_SIZE = 32;

// Set by adding ?debug=1 to the URL: shows FPS / position / collision boxes.
// (typeof check lets the pure-logic systems be unit-tested in Node, see tests/.)
export const DEBUG =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug');

export const PLAYER = {
  SPEED: 110,            // world pixels per second (same in all 8 directions)
  RUN_SPEED: 176,        // 1.6x walking speed, also the same in all 8 directions
  RUN_ANIM_SCALE: 1.6,   // walk animation plays this much faster while running
  FRAME_SIZE: 32,
  // Collision box = the player's feet, not the whole sprite (top-down convention).
  BODY_WIDTH: 14,
  BODY_HEIGHT: 10,
  BODY_OFFSET_X: 9,
  BODY_OFFSET_Y: 20,
  WALK_FPS: 8,
};

export const CAMERA = {
  LERP: 0.12,            // 0..1, lower = floatier. 1 = locked to the player.
  // How many tiles should fit vertically on screen. The zoom is derived from
  // this so the game looks the same size on a phone and on a desktop monitor.
  TILES_VISIBLE_VERTICAL: 11,
  MIN_ZOOM: 1,
  MAX_ZOOM: 4,
  ZOOM_STEP: 0.25,       // quantised zoom keeps pixel-art crisp
};

export const JOYSTICK = {
  // Sizes are fractions of the shorter screen side, then clamped in pixels.
  RADIUS_FRACTION: 0.15,
  MIN_RADIUS: 52,
  MAX_RADIUS: 92,
  MARGIN_FRACTION: 0.05,
  MIN_MARGIN: 20,
  DEAD_ZONE: 0.22,       // fraction of radius ignored near the centre
  HIT_SCALE: 1.9,        // touch area = radius * HIT_SCALE (forgiving thumbs)
  SNAP_8_WAY: true,      // quantise output to the 8 compass directions
};

export const UI = {
  BUTTON_SIZE: 56,       // CSS pixels, comfortably above the ~48px touch guideline
  BUTTON_MARGIN: 14,
  DEPTH: 1000,
};

export const DEPTH = {
  GROUND: 0,
  OBJECTS: 1,
  PLAYER: 10,
  ABOVE: 20,             // tree canopies etc. draw over the player
  LIGHT: 25,             // time-of-day lighting overlay (above everything in the world)
};

export const KEYS = {
  UP: ['W', 'UP'],
  DOWN: ['S', 'DOWN'],
  LEFT: ['A', 'LEFT'],
  RIGHT: ['D', 'RIGHT'],
  RUN: ['SHIFT'],
  REST: ['R'],
  MENU: ['M', 'ESC'],
};

// ============================== Phase 2 ====================================

// ---- Clock ----------------------------------------------------------------
export const TIME = {
  START_MINUTE_OF_DAY: 6 * 60,   // 06:00 when a new game starts
  REAL_MINUTES_PER_DAY: 20,      // 20 real minutes = 24 in-game hours (1 real second = 1.2 game minutes)
  MAX_FRAME_DELTA_MS: 1000,      // a long frame (tab switch, lag spike) can never skip more than this
};

// ---- Calendar -------------------------------------------------------------
export const CALENDAR = {
  MONTHS_PER_YEAR: 6,
  DAYS_PER_MONTH: 28,
  START_YEAR: 1,
  // Leave empty for "Month 1".."Month 6", or give custom names later, e.g.
  // ['Frostmoon', 'Seedtime', ...]. Missing names fall back to "Month N".
  MONTH_NAMES: [],
};

// ---- Day periods ----------------------------------------------------------
// `start` = minute of the day when the period begins. A period lasts until the
// next one starts; the last one wraps around midnight (Night: 21:00-05:59).
export const DAY_PERIODS = [
  { id: 'morning',   name: 'Morning',   start: 6 * 60 },    // 06:00-11:59
  { id: 'afternoon', name: 'Afternoon', start: 12 * 60 },   // 12:00-16:59
  { id: 'evening',   name: 'Evening',   start: 17 * 60 },   // 17:00-20:59
  { id: 'night',     name: 'Night',     start: 21 * 60 },   // 21:00-05:59
];

// ---- Energy (placeholder values, tune freely; the full energy system comes later) ----
// Drain is per REAL second of running. Recovery is per GAME hour, so standing,
// resting and sleeping can be compared directly (1 game hour = 50 real seconds):
//   standing still  24 / game hour  (~0.5 per real second)   slow
//   resting         72 / game hour  (3x standing)            faster
//   nap            120 / game hour  (5x standing)            sleeping is much faster
//   night sleep    150 / game hour  (see SLEEP below)
export const ENERGY = {
  MAX: 100,
  START: 60,                     // starts below max so recovery is visible
  RUN_DRAIN_PER_SEC: 6,          // ~17 s of running from full energy
  RUN_RESUME_AT: 10,             // after hitting 0, running stays locked until energy is back to this
  IDLE_REGEN_PER_HOUR: 24,       // standing still (not walking, not running)
  REST_REGEN_PER_HOUR: 72,       // while resting
};

// ---- Sleeping -------------------------------------------------------------
export const SLEEP = {
  NIGHT_PERIOD_ID: 'night',      // sleeping in this period = "night sleep"
  WAKE_MINUTE_OF_DAY: 6 * 60,    // night sleep ends at the next 06:00
  NIGHT_ENERGY_PER_HOUR: 150,    // energy per game hour of night sleep (capped at MAX)
  NAP_OPTIONS_MINUTES: [60, 120, 240],
  NAP_ENERGY_PER_HOUR: 120,
};

// ---- UI text ----------------------------------------------------------------
// Pixel font loaded in style.css. Falls back to monospace if it fails to load.
export const FONT = {
  FAMILY: '"Press Start 2P", monospace',
};

// ---- Time-of-day lighting ----------------------------------------------------
// One full-map MULTIPLY overlay tints the world; white (0xffffff) = no change, so
// daylight shows the original pixel art untouched. The colour is blended smoothly
// between these keyframes by the exact game time (wraps at midnight: the colour at
// 00:00 is used again at 24:00). `at` is the minute of the day.
//
//   Night 21:00-05:59 dark blue | Morning 06:00-11:59 soft warm
//   Afternoon 12:00-16:59 bright daylight | Evening 17:00-20:59 golden -> orange -> dusk
export const LIGHTING = {
  KEYFRAMES: [
    { at:  0 * 60,      color: 0x46568c },   // deep night blue
    { at:  5 * 60,      color: 0x46568c },   // night until 05:00, then dawn begins
    { at:  7 * 60,      color: 0xffe6cc },   // soft, slightly warm morning
    { at: 10 * 60,      color: 0xfff1e0 },
    { at: 12 * 60,      color: 0xffffff },   // bright natural daylight
    { at: 16 * 60,      color: 0xffffff },
    { at: 17 * 60,      color: 0xffe2ae },   // golden hour begins
    { at: 19 * 60,      color: 0xf2a566 },   // warm orange
    { at: 21 * 60,      color: 0x8a6a88 },   // dusk: dark purple-orange, getting darker
    { at: 22 * 60 + 30, color: 0x46568c },   // fully night
  ],
  SMOOTHING_PER_SEC: 3,          // how quickly the shown colour follows the target (hides jumps after skips)
  // Warm light pool around the player at night so the character and the ground
  // near them stay easy to see. Fades in as the world gets darker.
  GLOW: {
    RADIUS: 120,                 // world pixels
    COLOR: 0xffd9a0,
    MAX_ALPHA: 0.3,
    START_DARKNESS: 0.25,        // 0 = white overlay, 1 = black; glow begins above this
    FULL_DARKNESS: 0.6,
  },
};
