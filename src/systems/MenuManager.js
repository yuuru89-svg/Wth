import Emitter from './Emitter.js';

// MenuManager: tracks which menus are open. Opening any menu
//   - pauses the GAME CLOCK (under the reason "menu:<id>"), and
//   - tells input code (Movement, VirtualJoystick) that gameplay input is locked.
// It does NOT pause the Phaser scene, physics, animations or anything else, so
// unrelated systems keep running. Closing the last menu resumes the clock.
export default class MenuManager extends Emitter {
  /** @param {import('./TimeSystem.js').default} time */
  constructor(time) {
    super();
    this.time = time;
    this._open = [];
  }

  get isOpen() {
    return this._open.length > 0;
  }

  open(id) {
    if (this._open.includes(id)) return false;
    this._open.push(id);
    this.time.pause(`menu:${id}`);
    this.emit('open', id);
    return true;
  }

  close(id) {
    const i = this._open.indexOf(id);
    if (i === -1) return false;
    this._open.splice(i, 1);
    this.time.resume(`menu:${id}`);
    this.emit('close', id);
    return true;
  }

  closeAll() {
    [...this._open].forEach((id) => this.close(id));
  }
}
