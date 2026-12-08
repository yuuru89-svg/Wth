import { FONT } from '../config.js';

// Small shared helpers for pixel-style UI: text styles, durations, buttons.

/** UI scale from screen height: 1.0 on a ~400 px tall phone, up to 1.6 on large screens. */
export function uiScale(height) {
  return Phaser.Math.Clamp(height / 400, 1, 1.6);
}

export function textStyle(size, color = '#ffffff', extra = {}) {
  return { fontFamily: FONT.FAMILY, fontSize: `${Math.round(size)}px`, color, ...extra };
}

/** 30 -> "30 min", 60 -> "1 hr", 90 -> "1 hr 30 min", 240 -> "4 hr" */
export function formatDuration(minutes) {
  const m = Math.round(minutes);
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r} min`;
  return r === 0 ? `${h} hr` : `${h} hr ${r} min`;
}

/**
 * A touch-sized button. Returns a container with `.label`, `.enabled` and
 * `.hit` (the interactive rectangle). onClick fires on release over the
 * button (so sliding a finger off cancels it) and is deferred one tick, so a
 * handler may safely destroy or rebuild the UI it lives in.
 */
export function makeButton(scene, { w, h, label, size = 12, onClick, enabled = true, accent = 0x2f4a7a }) {
  const c = scene.add.container(0, 0);
  const fill = enabled ? accent : 0x2b2b2b;
  const bg = scene.add.rectangle(0, 0, w, h, fill, 1)
    .setStrokeStyle(2, enabled ? 0xffffff : 0x6a6a6a, enabled ? 0.9 : 0.6);
  const txt = scene.add.text(0, 0, label, textStyle(size, enabled ? '#ffffff' : '#8a8a8a', {
    align: 'center',
    lineSpacing: Math.round(size * 0.5),
    wordWrap: { width: w - 12 },
  })).setOrigin(0.5);
  c.add([bg, txt]);
  c.setSize(w, h);
  c.label = label;
  c.enabled = enabled;
  c.hit = bg;

  if (enabled) {
    let pressed = false;
    bg.setInteractive({ useHandCursor: true });
    bg.on('pointerdown', () => { pressed = true; bg.setFillStyle(0x4a6fb0, 1); });
    bg.on('pointerout', () => { pressed = false; bg.setFillStyle(fill, 1); });
    bg.on('pointerup', () => {
      const fire = pressed;
      pressed = false;
      bg.setFillStyle(fill, 1);
      if (fire && onClick) scene.time.delayedCall(0, onClick);
    });
  }
  return c;
}
