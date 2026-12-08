import Emitter from './Emitter.js';

// ActivityTimeSystem: reusable "this activity costs X minutes" logic for
// minigames (cooking, cleaning, working, ...).
//
// Lifecycle of one activity:
//   start(id)        -> returns a session; the game clock is PAUSED so the real
//                       seconds spent in the minigame are not counted
//   complete(session)-> adds the activity's duration to the clock ONCE, resumes
//   cancel(session)  -> resumes the clock, adds nothing
//
// Why time can't be counted twice:
//   1. The clock is paused for the whole session, so only the fixed duration
//      is ever added, never "duration + elapsed real time".
//   2. Each session can finish only once: a second complete()/cancel() on the
//      same session returns null and changes nothing.
//   3. Only one session can be active at a time.
export default class ActivityTimeSystem extends Emitter {
  /**
   * @param {object} opts
   * @param {import('./TimeSystem.js').default} opts.time
   * @param {Record<string,{id:string,name:string,durationMinutes:number}>} [opts.activities]
   */
  constructor({ time, activities = {} }) {
    super();
    this.time = time;
    this.registry = new Map();
    this._nextSessionId = 1;
    this._active = null;
    Object.values(activities).forEach((a) => this.register(a));
  }

  register(def) {
    if (!def || !def.id) throw new Error('Activity needs an id');
    if (!(def.durationMinutes > 0)) throw new Error(`Activity "${def.id}" needs durationMinutes > 0`);
    this.registry.set(def.id, { ...def });
  }

  get(id) {
    return this.registry.get(id);
  }

  list() {
    return [...this.registry.values()];
  }

  get activeSession() {
    return this._active;
  }

  /**
   * Begin an activity. `minutes` overrides the table duration for this run
   * (e.g. a minigame whose length depends on how well you did).
   * @returns {object|null} session, or null for an unknown id / another activity running
   */
  start(activityId, { minutes } = {}) {
    const def = this.registry.get(activityId);
    if (!def || this._active) return null;
    const session = {
      sessionId: this._nextSessionId++,
      activityId,
      name: def.name,
      minutes: minutes > 0 ? minutes : def.durationMinutes,
      state: 'active',
    };
    this._active = session;
    this.time.pause(this._reason(session));
    this.emit('start', session);
    return session;
  }

  /**
   * Finish the activity and advance the clock by its duration.
   * @returns {{activityId:string,name:string,minutes:number,from:object,to:object}|null}
   *          null if the session was already completed/cancelled (nothing is added twice)
   */
  complete(session) {
    if (!session || session.state !== 'active' || session !== this._active) return null;
    session.state = 'completed';
    this._active = null;
    const skipped = this.time.advanceMinutes(session.minutes, `activity:${session.activityId}`);
    this.time.resume(this._reason(session));
    const result = {
      activityId: session.activityId,
      name: session.name,
      minutes: session.minutes,
      from: skipped.from,
      to: skipped.to,
    };
    this.emit('complete', result);
    return result;
  }

  /** Abandon the activity: clock resumes, no time is added. */
  cancel(session) {
    if (!session || session.state !== 'active' || session !== this._active) return false;
    session.state = 'cancelled';
    this._active = null;
    this.time.resume(this._reason(session));
    this.emit('cancel', session);
    return true;
  }

  /** start + complete in one call, for activities with no minigame yet. */
  runInstant(activityId, options) {
    const session = this.start(activityId, options);
    return session ? this.complete(session) : null;
  }

  _reason(session) {
    return `activity:${session.sessionId}`;
  }
}
