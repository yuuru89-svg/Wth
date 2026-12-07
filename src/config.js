// Central place for tunable numbers. Nothing in here touches Phaser objects,
// so it can be imported by any scene, entity or system.

export const TILE_SIZE = 32;

// Set by adding ?debug=1 to the URL: shows FPS / position / collision boxes.
export const DEBUG = new URLSearchParams(window.location.search).has('debug');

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
