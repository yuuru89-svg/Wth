import { DEPTH, LIGHTING } from '../config.js';
import { createLightCurve, hexToRgb, rgbToHex, darknessOf } from './DayLight.js';

// Lighting: time-of-day atmosphere for the WORLD. One rectangle covering the
// whole map is drawn above the map layers with the MULTIPLY blend mode, which
// darkens/tints everything under it. No map tile or sprite is modified, and the
// HUD lives in a different scene, so it is never tinted.
//
//   daytime  colour = white, the overlay is hidden, the original art is untouched
//   dawn/dusk/night  colour from the keyframes in config.js (LIGHTING.KEYFRAMES)
//
// The colour is derived from TimeSystem.minuteOfDayExact every frame, so lighting
// follows the clock by itself, including after sleeping or activity time skips
// (the shown colour glides to the new target in about a second instead of snapping).
//
// At night a soft additive "light pool" follows the player so the character and
// the ground around them stay easy to see.
export default class Lighting {
  /**
   * @param {Phaser.Scene} scene  the Game scene
   * @param {import('./TimeSystem.js').default} time
   * @param {Phaser.GameObjects.Components.Transform} follow  object the glow follows (the player)
   */
  constructor(scene, time, follow) {
    this.scene = scene;
    this.time = time;
    this.follow = follow;
    this.curve = createLightCurve(LIGHTING.KEYFRAMES);
    this.current = null;            // colour being shown {r,g,b}
    this.shownHex = -1;
    this.darkness = 0;

    this.overlay = scene.add.rectangle(0, 0, scene.mapWidth, scene.mapHeight, 0xffffff, 1)
      .setOrigin(0, 0)
      .setDepth(DEPTH.LIGHT)
      .setBlendMode(Phaser.BlendModes.MULTIPLY);

    this.makeGlowTexture();
    this.glow = scene.add.image(0, 0, 'light-glow')
      .setDepth(DEPTH.LIGHT + 1)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(LIGHTING.GLOW.COLOR)
      .setAlpha(0)
      .setVisible(false);
    const size = LIGHTING.GLOW.RADIUS * 2;
    this.glow.setDisplaySize(size, size);

    this.snap();
  }

  /** Radial white -> transparent gradient, drawn once into a texture. */
  makeGlowTexture() {
    const textures = this.scene.textures;
    if (textures.exists('light-glow')) return;
    const size = 256;
    const tex = textures.createCanvas('light-glow', size, size);
    const ctx = tex.getContext();
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.15)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    tex.refresh();
  }

  /** The colour the world should have right now. */
  target() {
    return this.curve(this.time.minuteOfDayExact);
  }

  /** Jump straight to the target colour (used once at start). */
  snap() {
    this.current = this.target();
    this.apply();
  }

  /** Call every frame with the real frame time (ms). Runs even while the clock is paused. */
  update(deltaMs) {
    const t = this.target();
    const k = 1 - Math.exp(-(deltaMs / 1000) * LIGHTING.SMOOTHING_PER_SEC);
    const c = this.current;
    c.r += (t.r - c.r) * k;
    c.g += (t.g - c.g) * k;
    c.b += (t.b - c.b) * k;
    this.apply();
  }

  apply() {
    const hex = rgbToHex(this.current);
    if (hex !== this.shownHex) {                       // only touch the GPU object when the colour really changed
      this.shownHex = hex;
      this.overlay.setFillStyle(hex, 1);
      this.overlay.setVisible(hex !== 0xffffff);       // white multiply does nothing: skip drawing it
      this.darkness = darknessOf(hexToRgb(hex));
    }
    this.updateGlow();
  }

  updateGlow() {
    const G = LIGHTING.GLOW;
    const amount = Phaser.Math.Clamp((this.darkness - G.START_DARKNESS) / (G.FULL_DARKNESS - G.START_DARKNESS), 0, 1);
    const alpha = amount * G.MAX_ALPHA;
    this.glow.setVisible(alpha > 0.003);
    if (!this.glow.visible) return;
    this.glow.setAlpha(alpha);
    this.glow.setPosition(Math.round(this.follow.x), Math.round(this.follow.y - 8));
  }
}
