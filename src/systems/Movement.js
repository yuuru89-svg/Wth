import { KEYS } from '../config.js';

// MovementSystem: turns raw input (keyboard + virtual joystick) into ONE
// direction vector. It knows nothing about the player, physics or the map,
// so later phases can reuse it (e.g. for a controllable vehicle or cutscene
// override) without touching the Player or the Game scene.
//
//   getVector() -> Vector2 with length 0 (idle) or exactly 1 (moving).
//   Diagonals are normalised, so speed is identical in all 8 directions.
export default class MovementSystem {
  constructor(scene) {
    this.scene = scene;
    const kb = scene.input.keyboard;

    // addKey() also captures the key so arrow keys / space don't scroll the page.
    const make = (names) => names.map((n) => kb.addKey(n));
    this.keys = {
      up: make(KEYS.UP),
      down: make(KEYS.DOWN),
      left: make(KEYS.LEFT),
      right: make(KEYS.RIGHT),
    };
    this.runKeys = make(KEYS.RUN);
  }

  /** True while the player is asking to run: Shift (desktop) or the on-screen RUN button (touch). */
  isRunHeld() {
    const systems = this.scene.game.systems;
    if (systems && systems.menus.isOpen) return false;
    if (this.isDown(this.runKeys)) return true;
    const ui = this.scene.scene.get('UI');
    return !!(ui && ui.runButton && ui.runButton.held);
  }

  isDown(list) {
    return list.some((k) => k.isDown);
  }

  getVector(out = new Phaser.Math.Vector2()) {
    // 0) While a menu is open the player stands still (keys held when it opened are ignored).
    const systems = this.scene.game.systems;
    if (systems && systems.menus.isOpen) return out.set(0, 0);

    // 1) Keyboard has priority (desktop testing).
    let x = 0;
    let y = 0;
    if (this.isDown(this.keys.left)) x -= 1;
    if (this.isDown(this.keys.right)) x += 1;
    if (this.isDown(this.keys.up)) y -= 1;
    if (this.isDown(this.keys.down)) y += 1;
    if (x !== 0 || y !== 0) {
      return out.set(x, y).normalize();
    }

    // 2) Virtual joystick (lives in the UI scene, looked up lazily).
    const ui = this.scene.scene.get('UI');
    const joy = ui && ui.joystick;
    if (joy && joy.active) {
      return out.set(joy.x, joy.y);
    }
    return out.set(0, 0);
  }
}
