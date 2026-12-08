import Emitter from './Emitter.js';

// SleepSystem: rules for sleeping. It only decides WHAT sleeping does (how
// much time passes, how much energy returns); the fade-to-black and dialogs
// are drawn by the UI.
//
//  - At night (config.NIGHT_PERIOD_ID): one option, "sleep until morning". Time
//    jumps to the next 06:00 and energy is restored.
//  - Any other time: naps of fixed lengths. A nap never crosses midnight, so a
//    daytime nap can't start a new day by itself; options that would are
//    disabled.
//
// If you fall asleep before midnight, the calendar date changes while you
// sleep, so you wake up on a new day. If it is already after midnight, the
// date already changed and you simply wake up at 06:00 that day.
export default class SleepSystem extends Emitter {
  /**
   * @param {object} opts
   * @param {import('./TimeSystem.js').default} opts.time
   * @param {import('./Energy.js').default} opts.energy
   * @param {object} opts.config  the SLEEP block from config.js
   */
  constructor({ time, energy, config }) {
    super();
    this.time = time;
    this.energy = energy;
    this.config = config;
    this.isSleeping = false;
  }

  get isNight() {
    return this.time.now.period.id === this.config.NIGHT_PERIOD_ID;
  }

  /** Energy that would be restored for a sleep of `minutes` (before the cap). */
  _gainFor(minutes, perHour) {
    return (minutes / 60) * perHour;
  }

  _previewGain(rawGain) {
    return Math.min(rawGain, this.energy.max - this.energy.value);
  }

  /**
   * The choices to show right now.
   * @returns {{id:string, kind:'night'|'nap', minutes:number, enabled:boolean,
   *            energyGain:number, reason?:string}[]}
   */
  getOptions() {
    const cfg = this.config;
    if (this.isNight) {
      const minutes = this.time.minutesUntilNext(cfg.WAKE_MINUTE_OF_DAY);
      return [{
        id: 'night',
        kind: 'night',
        minutes,
        enabled: true,
        energyGain: this._previewGain(this._gainFor(minutes, cfg.NIGHT_ENERGY_PER_HOUR)),
      }];
    }
    const untilMidnight = this.time.minutesUntilMidnight;
    return cfg.NAP_OPTIONS_MINUTES.map((minutes) => {
      const enabled = minutes < untilMidnight;      // strictly before midnight
      return {
        id: `nap-${minutes}`,
        kind: 'nap',
        minutes,
        enabled,
        reason: enabled ? undefined : 'too late',
        energyGain: this._previewGain(this._gainFor(minutes, cfg.NAP_ENERGY_PER_HOUR)),
      };
    });
  }

  /**
   * Sleep using one of the options from getOptions().
   * @returns {object|null} result, or null if the option is invalid/disabled or already sleeping
   */
  sleep(optionId) {
    if (this.isSleeping) return null;
    const option = this.getOptions().find((o) => o.id === optionId);
    if (!option || !option.enabled) return null;

    this.isSleeping = true;
    try {
      const cfg = this.config;
      const perHour = option.kind === 'night' ? cfg.NIGHT_ENERGY_PER_HOUR : cfg.NAP_ENERGY_PER_HOUR;
      const energyBefore = this.energy.value;
      const skipped = this.time.advanceMinutes(option.minutes, 'sleep');
      this.energy.restore(this._gainFor(option.minutes, perHour));
      const result = {
        kind: option.kind,
        minutes: option.minutes,
        energyBefore,
        energyAfter: this.energy.value,
        from: skipped.from,
        to: skipped.to,
        newDay: skipped.to.date.dayIndex > skipped.from.date.dayIndex,
      };
      this.emit('slept', result);
      return result;
    } finally {
      this.isSleeping = false;
    }
  }
}
