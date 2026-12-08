import Emitter from './Emitter.js';

const DEFAULT_CONFIG = {
  RUN_DRAIN_PER_SEC: 6,
  RUN_RESUME_AT: 10,
  IDLE_REGEN_PER_HOUR: 24,
  REST_REGEN_PER_HOUR: 72,
};

// Energy: THE single energy value of the player (HUD bar, running, resting and
// sleeping all read and change this one object).
//
//   running   drains RUN_DRAIN_PER_SEC per real second; nothing regenerates
//   walking   no change (not "standing still", so no regeneration either)
//   standing  slow regeneration (IDLE_REGEN_PER_HOUR)
//   resting   faster regeneration (REST_REGEN_PER_HOUR)
//   sleeping  handled by SleepSystem through restore() (fastest, per game hour)
//
// Recovery rates are per GAME hour so they can be compared with sleeping and
// scale automatically if the day length changes. update() must only be called
// with the time that actually passed in the game: the caller passes 0 while the
// clock is paused (menus), so nothing regenerates behind a menu.
//
// Events: 'change' (value) fires on every change, so the HUD bar is always exact.
export default class Energy extends Emitter {
  /**
   * @param {object} opts
   * @param {number} [opts.max=100]
   * @param {number} [opts.start=max]
   * @param {object} [opts.config]            the ENERGY block from config.js
   * @param {number} [opts.gameMsPerRealMs=72] from TimeSystem (1 real ms = 72 game ms)
   */
  constructor({ max = 100, start = max, config = {}, gameMsPerRealMs = 72 } = {}) {
    super();
    this.max = max;
    this.value = Math.min(start, max);
    this.cfg = { ...DEFAULT_CONFIG, ...config };
    this.gameMsPerRealMs = gameMsPerRealMs;
    this.exhausted = this.value <= 0;
  }

  /** True when the player may run: not exhausted (energy hit 0 and has not recovered enough yet). */
  get canRun() {
    return !this.exhausted && this.value > 0;
  }

  /** Energy per REAL second equivalent of a per-game-hour rate. */
  perSecond(perHour) {
    return (perHour * this.gameMsPerRealMs) / 3600;      // perHour/3.6e6 per game ms * gameMs per real ms * 1000 ms
  }

  /**
   * Advance energy by `realMs` of real time spent in the given state.
   * Pass 0 (or skip) while the game clock is paused.
   */
  update(realMs, { running = false, moving = false, resting = false } = {}) {
    if (!(realMs > 0)) return;
    const sec = realMs / 1000;
    if (running) {
      this._change(-this.cfg.RUN_DRAIN_PER_SEC * sec);
    } else if (resting) {
      this._change(this.perSecond(this.cfg.REST_REGEN_PER_HOUR) * sec);
    } else if (!moving) {
      this._change(this.perSecond(this.cfg.IDLE_REGEN_PER_HOUR) * sec);
    }
  }

  /** Adds energy, capped at max (used by sleeping). Returns how much was actually gained. */
  restore(amount) {
    const before = this.value;
    this._change(Math.max(0, amount));
    return this.value - before;
  }

  set(value) {
    this.value = Math.max(0, Math.min(this.max, value));
    this._syncExhausted();
    this.emit('change', this.value);
  }

  _change(delta) {
    const before = this.value;
    this.value = Math.max(0, Math.min(this.max, this.value + delta));
    this._syncExhausted();
    if (this.value !== before) this.emit('change', this.value);
  }

  // Hitting 0 locks running; it unlocks again at RUN_RESUME_AT (prevents run/walk flicker at ~0).
  _syncExhausted() {
    if (this.value <= 0) this.exhausted = true;
    else if (this.exhausted && this.value >= this.cfg.RUN_RESUME_AT) this.exhausted = false;
  }
}
