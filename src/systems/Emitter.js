// Tiny event emitter. The time/sleep/activity systems use this instead of
// Phaser's emitter so they have no Phaser dependency and can be unit-tested
// in plain Node (see tests/).
export default class Emitter {
  constructor() {
    this._listeners = new Map();
  }

  on(event, fn, ctx) {
    if (!this._listeners.has(event)) this._listeners.set(event, []);
    this._listeners.get(event).push({ fn, ctx });
    return this;
  }

  off(event, fn, ctx) {
    const list = this._listeners.get(event);
    if (!list) return this;
    this._listeners.set(event, list.filter((l) => !(l.fn === fn && l.ctx === ctx)));
    return this;
  }

  emit(event, ...args) {
    const list = this._listeners.get(event);
    if (!list) return false;
    for (const l of list.slice()) l.fn.apply(l.ctx, args);   // slice: listeners may unsubscribe while firing
    return list.length > 0;
  }
}
