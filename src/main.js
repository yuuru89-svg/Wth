import { DEBUG } from './config.js';
import Boot from './scenes/Boot.js';
import Game from './scenes/Game.js';
import UI from './scenes/UI.js';
import { showFatal } from './ui/fatal.js';

// Phaser itself is loaded by a classic <script> tag in index.html (global `Phaser`).

const config = {
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#1b2a1f',
  pixelArt: true,                 // nearest-neighbour scaling, crisp tiles
  roundPixels: true,
  antialias: false,
  scale: {
    // RESIZE makes the canvas follow the window, so any phone aspect ratio,
    // orientation change or browser-bar collapse is handled by Phaser.
    mode: Phaser.Scale.RESIZE,
    width: '100%',
    height: '100%',
    autoCenter: Phaser.Scale.NO_CENTER,
  },
  input: {
    activePointers: 3,            // joystick + extra touches
    touch: { capture: true },     // call preventDefault on touch events
  },
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: 0 }, debug: false },
  },
  fps: { target: 60, smoothStep: true },
  scene: [Boot, Game, UI],
};

try {
  const game = new Phaser.Game(config);
  if (DEBUG) window.__game = game;   // handy for the console and automated tests

  // --- Mobile hardening -----------------------------------------------------
  const stop = (e) => e.preventDefault();
  // Block pinch zoom / long-press menus / iOS gesture events.
  document.addEventListener('gesturestart', stop);
  document.addEventListener('gesturechange', stop);
  document.addEventListener('contextmenu', stop);
  document.addEventListener('touchmove', stop, { passive: false });
  document.addEventListener('touchstart', (e) => {
    if (e.touches.length > 1) e.preventDefault();      // multi-touch page zoom
  }, { passive: false });
  // Double-tap-to-zoom guard.
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (now - lastTouchEnd < 350) e.preventDefault();
    lastTouchEnd = now;
  }, { passive: false });

  // Orientation / address-bar changes: let the layout settle, then re-measure.
  const refresh = () => {
    game.scale.refresh();
    setTimeout(() => game.scale.refresh(), 250);
    setTimeout(() => game.scale.refresh(), 800);
  };
  window.addEventListener('orientationchange', refresh);
  window.addEventListener('resize', () => game.scale.refresh());
  if (window.visualViewport) window.visualViewport.addEventListener('resize', () => game.scale.refresh());
} catch (err) {
  console.error(err);
  showFatal('Could not start the game.\n\n' + (err && err.message ? err.message : err));
}
