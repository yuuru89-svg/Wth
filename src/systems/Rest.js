import Emitter from './Emitter.js';

// RestSystem: the simple "rest" interaction. There was no resting activity
// before, so this is deliberately tiny: a boolean state.
//
//   start()  begin resting (from the menu's Rest button or the R key). Refused when
//            energy is already full.
//   stop()   end resting. Also happens automatically when
//              - the player tries to move (Player.update),
//              - energy becomes full,
//              - the player goes to sleep (wired in GameSystems).
//
// While `active`, the clock keeps running (resting takes game time) and Energy
// regenerates at the faster REST rate. The system itself changes no energy.
export default class RestSystem extends Emitter {
  /** @param {import('./Energy.js').default} energy */
  constructor(energy) {
    super();
    this.energy = energy;
    this.active = false;
    energy.on('change', () => {
      if (this.active && this.energy.value >= this.energy.max) this.stop();
    });
  }

  start() {
    if (this.active || this.energy.value >= this.energy.max) return false;
    this.active = true;
    this.emit('start');
    return true;
  }

  stop() {
    if (!this.active) return false;
    this.active = false;
    this.emit('stop');
    return true;
  }

  toggle() {
    return this.active ? !this.stop() : this.start();
  }
}
