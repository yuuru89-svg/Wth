import { JOYSTICK, UI } from '../config.js';

const EIGHTH = Math.PI / 4;

// VirtualJoystick: a fixed on-screen stick in the bottom-left corner.
//
//   joystick.active -> true while a finger is holding it
//   joystick.x / .y -> direction vector (length 0 or 1), 8-way snapped
//
// It tracks ONE specific touch (pointer id), so other fingers (future action
// buttons) never steer it, and releasing that finger always stops movement.
export default class VirtualJoystick {
  /** @param {Phaser.Scene} scene  the UI scene (zoom 1, no scrolling) */
  constructor(scene) {
    this.scene = scene;
    this.active = false;
    this.x = 0;
    this.y = 0;
    this.pointerId = null;

    this.cx = 0;
    this.cy = 0;
    this.radius = 60;

    this.base = scene.add.graphics().setDepth(UI.DEPTH);
    this.knob = scene.add.graphics().setDepth(UI.DEPTH + 1);

    const input = scene.input;
    input.on('pointerdown', this.onDown, this);
    input.on('pointermove', this.onMove, this);
    input.on('pointerup', this.onUp, this);
    input.on('pointerupoutside', this.onUp, this);
    input.on('gameout', this.reset, this);

    // Safety nets: if the browser steals the touch (call, notification, tab switch)
    // the stick must not stay "stuck" and keep the player walking.
    this._reset = () => this.reset();
    window.addEventListener('blur', this._reset);
    window.addEventListener('touchcancel', this._reset);
    document.addEventListener('visibilitychange', this._reset);

    scene.events.once('shutdown', () => this.destroy());
    this.layout(scene.scale.width, scene.scale.height);
  }

  layout(width, height) {
    const short = Math.min(width, height);
    this.radius = Phaser.Math.Clamp(short * JOYSTICK.RADIUS_FRACTION, JOYSTICK.MIN_RADIUS, JOYSTICK.MAX_RADIUS);
    const margin = Math.max(JOYSTICK.MIN_MARGIN, short * JOYSTICK.MARGIN_FRACTION);
    this.cx = margin + this.radius;
    this.cy = height - margin - this.radius;

    const r = this.radius;
    this.base.clear();
    this.base.fillStyle(0x000000, 0.28).fillCircle(0, 0, r);
    this.base.lineStyle(3, 0xffffff, 0.55).strokeCircle(0, 0, r);
    this.base.lineStyle(2, 0xffffff, 0.22).strokeCircle(0, 0, r * JOYSTICK.DEAD_ZONE);
    this.base.setPosition(this.cx, this.cy);

    this.knob.clear();
    this.knob.fillStyle(0xffffff, 0.55).fillCircle(0, 0, r * 0.42);
    this.knob.lineStyle(3, 0xffffff, 0.85).strokeCircle(0, 0, r * 0.42);
    this.knob.setPosition(this.cx, this.cy);
    if (this.active) this.reset();     // layout changed under the finger: stop safely
  }

  onDown(pointer) {
    if (this.pointerId !== null) return;
    const systems = this.scene.game.systems;
    if (systems && systems.menus.isOpen) return;       // menus own the touch input
    const run = this.scene.runButton;
    if (run && run.contains(pointer.x, pointer.y)) return;   // a touch on RUN never steers
    const hit = this.radius * JOYSTICK.HIT_SCALE;
    if (Phaser.Math.Distance.Between(pointer.x, pointer.y, this.cx, this.cy) > hit) return;
    this.pointerId = pointer.id;
    this.active = true;
    this.track(pointer);
  }

  onMove(pointer) {
    if (pointer.id === this.pointerId) this.track(pointer);
  }

  onUp(pointer) {
    if (pointer.id === this.pointerId) this.reset();
  }

  track(pointer) {
    const dx = pointer.x - this.cx;
    const dy = pointer.y - this.cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, this.radius);
    const angle = Math.atan2(dy, dx);

    // Knob follows the finger smoothly (clamped to the rim) ...
    this.knob.setPosition(this.cx + Math.cos(angle) * clamped, this.cy + Math.sin(angle) * clamped);

    // ... while the output is a clean 8-direction unit vector.
    if (clamped / this.radius < JOYSTICK.DEAD_ZONE) {
      this.x = 0;
      this.y = 0;
      return;
    }
    const a = JOYSTICK.SNAP_8_WAY ? Math.round(angle / EIGHTH) * EIGHTH : angle;
    this.x = Math.abs(Math.cos(a)) < 1e-6 ? 0 : Math.cos(a);
    this.y = Math.abs(Math.sin(a)) < 1e-6 ? 0 : Math.sin(a);
  }

  reset() {
    this.pointerId = null;
    this.active = false;
    this.x = 0;
    this.y = 0;
    this.knob.setPosition(this.cx, this.cy);
  }

  destroy() {
    const input = this.scene.input;
    input.off('pointerdown', this.onDown, this);
    input.off('pointermove', this.onMove, this);
    input.off('pointerup', this.onUp, this);
    input.off('pointerupoutside', this.onUp, this);
    input.off('gameout', this.reset, this);
    window.removeEventListener('blur', this._reset);
    window.removeEventListener('touchcancel', this._reset);
    document.removeEventListener('visibilitychange', this._reset);
  }
}
