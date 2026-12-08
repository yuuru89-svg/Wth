import Emitter from './Emitter.js';
import { createPeriodResolver } from './DayPeriods.js';

const MINUTE_MS = 60 * 1000;
const DAY_MINUTES = 24 * 60;
const DAY_MS = DAY_MINUTES * MINUTE_MS;

// TimeSystem: THE single source of game time. Every other system reads time
// from here and changes it only through advanceMinutes() / advanceToNext().
//
// Internally time is one number: `ms` = game milliseconds since 00:00 on the
// first day of the calendar. Clock, period and date are all derived from it,
// so they can never disagree with each other.
//
// Real time -> game time: 24 h = REAL_MINUTES_PER_DAY real minutes. With 20,
// 1 real ms = 72 game ms, i.e. 1 real second = 1.2 game minutes.
//
// Pausing uses *reasons* ("menu:menu", "sleep", "activity:3" ...). The clock
// runs only while NO reason is active, so two systems pausing at once can't
// accidentally un-pause each other. The clock never touches physics, input or
// animations; "paused" just means update() stops adding time.
//
// Events (all carry a snapshot, see `now`):
//   'minutechange'  the displayed minute changed (HUD refresh)
//   'periodchange'  { from, to } day period changed
//   'daychange'     a midnight was crossed (fires once per day crossed)
//   'monthchange' / 'yearchange'   the calendar rolled over
//   'skip'          { minutes, source, from, to } time was advanced by a system
//   'pause' / 'resume'
export default class TimeSystem extends Emitter {
  /**
   * @param {object} opts
   * @param {import('./Calendar.js').default} opts.calendar
   * @param {{id:string,name:string,start:number}[]} opts.periods
   * @param {number} [opts.startMinuteOfDay=360]
   * @param {number} [opts.realMinutesPerDay=20]
   * @param {number} [opts.maxFrameDeltaMs=1000]
   */
  constructor({ calendar, periods, startMinuteOfDay = 360, realMinutesPerDay = 20, maxFrameDeltaMs = 1000 }) {
    super();
    this.calendar = calendar;
    this.getPeriodFor = createPeriodResolver(periods);
    this.gameMsPerRealMs = DAY_MS / (realMinutesPerDay * MINUTE_MS);
    this.maxFrameDeltaMs = maxFrameDeltaMs;

    this.ms = startMinuteOfDay * MINUTE_MS;
    this._reasons = new Set();

    // Last values we announced, to detect changes cheaply every frame.
    this._minute = Math.floor(this.ms / MINUTE_MS);
    this._day = Math.floor(this.ms / DAY_MS);
    this._periodId = this.getPeriodFor(this.minuteOfDay).id;
  }

  // ---- Reading time ---------------------------------------------------------

  get minuteOfDay() {
    return Math.floor((this.ms % DAY_MS) / MINUTE_MS);
  }

  /** Minute of the day with the fractional part (0 <= x < 1440). Smooth, for lighting. */
  get minuteOfDayExact() {
    return (this.ms % DAY_MS) / MINUTE_MS;
  }

  /** Whole snapshot of "now". Cheap enough to call per minute, not meant for per-frame use. */
  get now() {
    const minuteOfDay = this.minuteOfDay;
    const dayIndex = Math.floor(this.ms / DAY_MS);
    return {
      totalMs: this.ms,
      dayIndex,
      minuteOfDay,
      hour: Math.floor(minuteOfDay / 60),
      minute: minuteOfDay % 60,
      time: TimeSystem.formatTime(minuteOfDay),
      period: this.getPeriodFor(minuteOfDay),
      date: this.calendar.fromDayIndex(dayIndex),
    };
  }

  static formatTime(minuteOfDay) {
    const h = Math.floor(minuteOfDay / 60);
    const m = minuteOfDay % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  /** Game minutes from now until the clock next shows `minuteOfDay` (a full day if it is exactly that time). */
  minutesUntilNext(minuteOfDay) {
    let remainingMs = (minuteOfDay * MINUTE_MS - (this.ms % DAY_MS) + DAY_MS) % DAY_MS;
    if (remainingMs === 0) remainingMs = DAY_MS;
    return remainingMs / MINUTE_MS;
  }

  /** Game minutes left until midnight (when the date changes). */
  get minutesUntilMidnight() {
    return (DAY_MS - (this.ms % DAY_MS)) / MINUTE_MS;
  }

  // ---- Pausing --------------------------------------------------------------

  get isPaused() {
    return this._reasons.size > 0;
  }

  pause(reason = 'manual') {
    if (this._reasons.has(reason)) return;
    const wasRunning = !this.isPaused;
    this._reasons.add(reason);
    if (wasRunning) this.emit('pause', reason);
  }

  resume(reason = 'manual') {
    if (!this._reasons.delete(reason)) return;
    if (!this.isPaused) this.emit('resume', reason);
  }

  // ---- Moving time forward --------------------------------------------------

  /** Called once per frame by the Game scene with the frame time in real ms. */
  update(deltaMs) {
    if (this.isPaused || !(deltaMs > 0)) return;
    const d = Math.min(deltaMs, this.maxFrameDeltaMs);
    this.ms += d * this.gameMsPerRealMs;
    this._announceChanges();
  }

  /**
   * Skip forward by `minutes` of game time (sleeping, activities...).
   * Works even while the clock is paused, because it is an explicit request.
   * @returns {{minutes:number, source:string, from:object, to:object}|null}
   */
  advanceMinutes(minutes, source = 'skip') {
    if (!(minutes > 0)) return null;
    const from = this.now;
    this.ms += minutes * MINUTE_MS;
    this._announceChanges();
    const result = { minutes, source, from, to: this.now };
    this.emit('skip', result);
    return result;
  }

  /** Skip forward to the next time the clock reads `minuteOfDay` (e.g. next 06:00). */
  advanceToNext(minuteOfDay, source = 'skip') {
    return this.advanceMinutes(this.minutesUntilNext(minuteOfDay), source);
  }

  // ---- Internals ------------------------------------------------------------

  _announceChanges() {
    const minute = Math.floor(this.ms / MINUTE_MS);
    if (minute === this._minute) return;          // the common case: nothing to announce

    const prevDay = this._day;
    const day = Math.floor(this.ms / DAY_MS);
    this._minute = minute;
    this._day = day;

    // One event per midnight crossed, so a long skip can't hide a month/year change.
    for (let d = prevDay + 1; d <= day; d++) {
      const date = this.calendar.fromDayIndex(d);
      const before = this.calendar.fromDayIndex(d - 1);
      this.emit('daychange', date);
      if (date.month !== before.month) this.emit('monthchange', date);
      if (date.year !== before.year) this.emit('yearchange', date);
    }

    const period = this.getPeriodFor(this.minuteOfDay);
    if (period.id !== this._periodId) {
      const from = this._periodId;
      this._periodId = period.id;
      this.emit('periodchange', { from, to: period });
    }

    this.emit('minutechange', this.now);
  }
}
