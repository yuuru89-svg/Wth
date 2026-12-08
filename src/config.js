// Central place for tunable numbers. Nothing in here touches Phaser objects,
// so it can be imported by any scene, entity or system.

export const TILE_SIZE = 32;

// Set by adding ?debug=1 to the URL: shows FPS / position / collision boxes.
// (typeof check lets the pure-logic systems be unit-tested in Node, see tests/.)
export const DEBUG =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug');

export const PLAYER = {
  SPEED: 110,            // world pixels per second (same in all 8 directions)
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
};

export const KEYS = {
  UP: ['W', 'UP'],
  DOWN: ['S', 'DOWN'],
  LEFT: ['A', 'LEFT'],
  RIGHT: ['D', 'RIGHT'],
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

// ---- Energy (PLACEHOLDER: the full energy system comes in a later phase) ----
export const ENERGY = {
  MAX: 100,
  START: 60,                     // starts below max so sleep visibly restores it
};

// ---- Sleeping -------------------------------------------------------------
export const SLEEP = {
  NIGHT_PERIOD_ID: 'night',      // sleeping in this period = "night sleep"
  WAKE_MINUTE_OF_DAY: 6 * 60,    // night sleep ends at the next 06:00
  NIGHT_ENERGY_PER_HOUR: 14,     // 8 h of night sleep restores ~110 (capped at MAX)
  NAP_OPTIONS_MINUTES: [60, 120, 240],
  NAP_ENERGY_PER_HOUR: 8,
};

// ---- UI text ----------------------------------------------------------------
// Pixel font loaded in style.css. Falls back to monospace if it fails to load.
export const FONT = {
  FAMILY: '"Press Start 2P", monospace',
};
