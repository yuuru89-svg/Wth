import { UI } from '../config.js';
import { textStyle } from './widgets.js';

// RunButton: big round "RUN" button in the bottom-right corner (the joystick is
// bottom-left). Hold it to run, release to walk.
//
// It does not interfere with the joystick because each control tracks ONE
// specific touch (pointer id) and only reacts to touches that START on it:
//   - a finger that starts on the joystick can never press RUN, and vice versa;
//   - both can be held at the same time (multi-touch);
//   - releasing the finger that holds RUN always releases it, wherever it is.
//
//   runButton.held -> true while a finger is holding it (read by MovementSystem)
export default class RunButton {
  /**
   * @param {Phaser.Scene} scene  the UI scene
   * @param {object} systems       game.systems
   */
  constructor(scene, systems) {
    this.scene = scene;
    this.systems = systems;
    this.held = false;
    this.pointerId = null;
    this.radius = 42;
    this.cx = 0;
    this.cy = 0;
    this.state = '';

    this.circle = scene.add.circle(0, 0, this.radius, 0x2f4a7a, 0.55)
      .setStrokeStyle(3, 0xffffff, 0.7).setDepth(UI.DEPTH);
    this.label = scene.add.text(0, 0, 'RUN', textStyle(14)).setOrigin(0.5).setDepth(UI.DEPTH + 1);

    this.circle.on('pointerdown', this.onDown, this);
    scene.input.on('pointerup', this.onUp, this);
    scene.input.on('pointerupoutside', this.onUp, this);
    scene.input.on('gameout', this.reset, this);

    // Safety nets, like the joystick: never stay "stuck" if the browser steals the touch.
    this._reset = () => this.reset();
    window.addEventListener('blur', this._reset);
    window.addEventListener('touchcancel', this._reset);
    document.addEventListener('visibilitychange', this._reset);

    scene.events.once('shutdown', () => this.destroy());
  }

  layout(width, height) {
    const short = Math.min(width, height);
    this.radius = Phaser.Math.Clamp(short * 0.11, 38, 54);
    const margin = Math.max(20, short * 0.05);
    this.cx = width - margin - this.radius;
    this.cy = height - margin - this.radius;

    const r = this.radius;
    this.circle.setPosition(this.cx, this.cy).setRadius(r);
    this.circle.setSize(r * 2, r * 2);
    // Slightly generous circular touch area (local coordinates: centre = (r, r)).
    this.circle.removeInteractive();
    this.circle.setInteractive(new Phaser.Geom.Circle(r, r, r * 1.15), Phaser.Geom.Circle.Contains);
    this.label.setFontSize(`${Math.round(r * 0.34)}px`).setPosition(this.cx, this.cy);
    this.reset();
    this.state = '';
    this.refresh();
  }

  /** True if a screen point lies on the button (the joystick uses this to ignore such touches). */
  contains(x, y) {
    return Phaser.Math.Distance.Between(x, y, this.cx, this.cy) <= this.radius * 1.3;
  }

  onDown(pointer) {
    if (this.pointerId !== null || this.systems.menus.isOpen) return;
    this.pointerId = pointer.id;
    this.held = true;
    this.refresh();
  }

  onUp(pointer) {
    if (pointer.id === this.pointerId) this.reset();
  }

  reset() {
    this.pointerId = null;
    this.held = false;
    this.refresh();
  }

  /** Cheap per-frame visual sync: grey when running is locked, bright while held. */
  refresh() {
    const locked = !this.systems.energy.canRun;
    const state = locked ? 'locked' : this.held ? 'held' : 'idle';
    if (state === this.state) return;
    this.state = state;
    if (state === 'locked') {
      this.circle.setFillStyle(0x3a3a3a, 0.55).setStrokeStyle(3, 0xffffff, 0.35);
      this.label.setColor('#8a8a8a');
    } else if (state === 'held') {
      this.circle.setFillStyle(0x5a8fe0, 0.9).setStrokeStyle(3, 0xffffff, 0.95);
      this.label.setColor('#ffffff');
    } else {
      this.circle.setFillStyle(0x2f4a7a, 0.55).setStrokeStyle(3, 0xffffff, 0.7);
      this.label.setColor('#ffffff');
    }
  }

  destroy() {
    const input = this.scene.input;
    input.off('pointerup', this.onUp, this);
    input.off('pointerupoutside', this.onUp, this);
    input.off('gameout', this.reset, this);
    window.removeEventListener('blur', this._reset);
    window.removeEventListener('touchcancel', this._reset);
    document.removeEventListener('visibilitychange', this._reset);
  }
}
