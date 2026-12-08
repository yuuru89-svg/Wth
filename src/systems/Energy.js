import Emitter from './Emitter.js';

// Energy: PLACEHOLDER holder for the player's energy value so sleeping has
// something to restore. The real energy system (drain from activities, effects
// of being tired, ...) is planned for a later phase and will replace/extend this.
export default class Energy extends Emitter {
  constructor({ max = 100, start = max } = {}) {
    super();
    this.max = max;
    this.value = Math.min(start, max);
  }

  /** Adds energy, capped at max. Returns how much was actually gained. */
  restore(amount) {
    const before = this.value;
    this.value = Math.min(this.max, this.value + Math.max(0, amount));
    const gained = this.value - before;
    if (gained !== 0) this.emit('change', this.value);
    return gained;
  }

  set(value) {
    this.value = Math.max(0, Math.min(this.max, value));
    this.emit('change', this.value);
  }
}
