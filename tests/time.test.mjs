// Run with:  node tests/time.test.mjs
// Tests the pure game logic (no browser, no Phaser needed).
import assert from 'node:assert/strict';
import { createSystems } from '../src/systems/GameSystems.js';
import Calendar from '../src/systems/Calendar.js';

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  ok  ', name);
  } catch (e) {
    console.log('  FAIL', name, '\n      ', e.message);
    process.exitCode = 1;
  }
}

// Advance the clock by simulated real time, in 1-second frames (like ~1 fps lag-free steps).
function runReal(sys, seconds, frameMs = 1000) {
  for (let t = 0; t < seconds * 1000; t += frameMs) sys.time.update(frameMs);
}
const clock = (s) => s.time.now.time;
const dateStr = (s) => { const d = s.time.now.date; return `Y${d.year} M${d.month} D${d.day}`; };

console.log('Clock');
test('starts at 06:00 on Year 1, Month 1, Day 1', () => {
  const s = createSystems();
  assert.equal(clock(s), '06:00');
  assert.equal(dateStr(s), 'Y1 M1 D1');
  assert.equal(s.time.now.period.id, 'morning');
});

test('1 real second = 1.2 game minutes (60 s -> 72 min)', () => {
  const s = createSystems();
  runReal(s, 60);
  assert.equal(clock(s), '07:12');
});

test('one full day = exactly 20 real minutes', () => {
  const s = createSystems();
  runReal(s, 20 * 60 - 1);
  assert.equal(clock(s), '05:58');               // 1199 s * 1.2 = 1438.8 min -> 05:58:48
  assert.equal(dateStr(s), 'Y1 M1 D2');          // date rolled over at midnight (after 18 h = 900 real s)
  runReal(s, 1);
  assert.equal(clock(s), '06:00');               // exactly 24 h = 1200 real seconds
  assert.equal(s.time.now.dayIndex, 1);
});

test('the date changes at midnight (18 h after the 06:00 start = 15 real minutes)', () => {
  const s = createSystems();
  runReal(s, 15 * 60 - 1);
  assert.equal(clock(s), '23:58');
  assert.equal(dateStr(s), 'Y1 M1 D1');
  runReal(s, 1);
  assert.equal(clock(s), '00:00');
  assert.equal(dateStr(s), 'Y1 M1 D2');
});

test('same result with 60 fps frames (16.667 ms)', () => {
  const s = createSystems();
  for (let i = 0; i < 60 * 60; i++) s.time.update(1000 / 60);   // 60 real seconds
  assert.equal(clock(s), '07:12');
});

test('a huge frame (tab switch) is clamped to maxFrameDeltaMs', () => {
  const s = createSystems();
  s.time.update(10 * 60 * 1000);
  assert.equal(clock(s), '06:01');     // only 1 s counted = 1.2 min
});

console.log('Pausing');
test('menu pauses the clock and closing it resumes', () => {
  const s = createSystems();
  runReal(s, 10);
  const before = clock(s);
  s.menus.open('menu');
  assert.ok(s.time.isPaused);
  runReal(s, 120);
  assert.equal(clock(s), before);
  s.menus.close('menu');
  assert.ok(!s.time.isPaused);
  runReal(s, 10);
  assert.notEqual(clock(s), before);
});

test('pause reasons stack: closing one menu does not resume while another reason is active', () => {
  const s = createSystems();
  s.menus.open('menu');
  s.time.pause('other');
  s.menus.close('menu');
  assert.ok(s.time.isPaused);
  s.time.resume('other');
  assert.ok(!s.time.isPaused);
});

test('opening/closing the same menu twice is harmless', () => {
  const s = createSystems();
  assert.equal(s.menus.open('menu'), true);
  assert.equal(s.menus.open('menu'), false);
  assert.equal(s.menus.close('menu'), true);
  assert.equal(s.menus.close('menu'), false);
  assert.ok(!s.time.isPaused);
});

console.log('Day periods');
test('period boundaries: 05:59 night, 06:00 morning, 11:59/12:00, 16:59/17:00, 20:59/21:00', () => {
  const s = createSystems();
  const at = (h, m) => {
    s.time.ms = ((h * 60 + m) * 60000) + 5 * 86400000;   // any day
    return s.time.now.period.id;
  };
  assert.equal(at(0, 0), 'night');
  assert.equal(at(5, 59), 'night');
  assert.equal(at(6, 0), 'morning');
  assert.equal(at(11, 59), 'morning');
  assert.equal(at(12, 0), 'afternoon');
  assert.equal(at(16, 59), 'afternoon');
  assert.equal(at(17, 0), 'evening');
  assert.equal(at(20, 59), 'evening');
  assert.equal(at(21, 0), 'night');
  assert.equal(at(23, 59), 'night');
});

test('periodchange fires at 12:00, 17:00, 21:00 and 06:00 while playing', () => {
  const s = createSystems();
  const seen = [];
  s.time.on('periodchange', ({ to }) => seen.push(`${to.id}@${clock(s)}`));
  runReal(s, 20 * 60);   // a full day
  assert.deepEqual(seen, ['afternoon@12:00', 'evening@17:00', 'night@21:00', 'morning@06:00']);
});

console.log('Calendar');
test('Day 28 rolls into the next month, Month 6 into the next year', () => {
  const c = new Calendar({ monthsPerYear: 6, daysPerMonth: 28 });
  const f = (i) => { const d = c.fromDayIndex(i); return `${d.year}/${d.month}/${d.day}`; };
  assert.equal(f(0), '1/1/1');
  assert.equal(f(27), '1/1/28');
  assert.equal(f(28), '1/2/1');
  assert.equal(f(167), '1/6/28');
  assert.equal(f(168), '2/1/1');
  assert.equal(c.daysPerYear, 168);
});

test('playing through 28 days changes month; events fire once each', () => {
  const s = createSystems();
  const log = [];
  s.time.on('daychange', () => log.push('day'));
  s.time.on('monthchange', (d) => log.push(`month${d.month}`));
  s.time.on('yearchange', (d) => log.push(`year${d.year}`));
  runReal(s, 28 * 20 * 60);
  assert.equal(dateStr(s), 'Y1 M2 D1');
  assert.equal(log.filter((x) => x === 'day').length, 28);
  assert.deepEqual(log.filter((x) => x.startsWith('month')), ['month2']);
});

test('a long skip across a year end fires month and year events', () => {
  const s = createSystems();
  const events = [];
  s.time.on('monthchange', (d) => events.push(`m${d.month}`));
  s.time.on('yearchange', (d) => events.push(`y${d.year}`));
  s.time.advanceMinutes(168 * 24 * 60);        // exactly one year
  assert.equal(dateStr(s), 'Y2 M1 D1');
  assert.equal(events.filter((e) => e.startsWith('y')).length, 1);
  assert.equal(events.filter((e) => e.startsWith('m')).length, 6);
});

test('custom month names are supported', () => {
  const s = createSystems();
  s.calendar.setMonthNames(['Frost', 'Seed']);
  assert.equal(s.time.now.date.monthName, 'Frost');
  s.calendar.monthNames.length = 0;
  assert.equal(s.time.now.date.monthName, 'Month 1');
});

console.log('Sleeping');
test('daytime nap skips time, restores energy, does NOT start a new day', () => {
  const s = createSystems();
  assert.equal(s.sleep.isNight, false);
  const day0 = s.time.now.dayIndex;
  const e0 = s.energy.value;
  const r = s.sleep.sleep('nap-120');
  assert.equal(clock(s), '08:00');
  assert.equal(s.time.now.dayIndex, day0);
  assert.equal(r.newDay, false);
  assert.ok(s.energy.value > e0);
  assert.equal(s.energy.value, e0 + 16);       // 2 h * 8/h
});

test('nap options that would cross midnight are disabled', () => {
  const s = createSystems();
  s.time.ms = (20 * 60 + 30) * 60000;           // 20:30, evening = daytime
  assert.equal(s.sleep.isNight, false);
  const o = Object.fromEntries(s.sleep.getOptions().map((x) => [x.id, x.enabled]));
  assert.deepEqual(o, { 'nap-60': true, 'nap-120': true, 'nap-240': false });
  assert.equal(s.sleep.sleep('nap-240'), null);
});

test('night sleep at 22:00 -> next morning 06:00 on the next day, energy restored', () => {
  const s = createSystems();
  s.time.ms = (22 * 60) * 60000;                // 22:00 Day 1
  assert.equal(s.sleep.isNight, true);
  const opts = s.sleep.getOptions();
  assert.equal(opts.length, 1);
  const r = s.sleep.sleep('night');
  assert.equal(clock(s), '06:00');
  assert.equal(dateStr(s), 'Y1 M1 D2');
  assert.equal(r.newDay, true);
  assert.equal(r.minutes, 8 * 60);
  assert.equal(s.energy.value, 100);            // 60 + 8*14 capped
});

test('night sleep after midnight (02:00) wakes at 06:00 the same date', () => {
  const s = createSystems();
  s.time.ms = (24 * 60 + 2 * 60) * 60000;       // Day 2, 02:00
  assert.equal(s.sleep.isNight, true);
  const r = s.sleep.sleep('night');
  assert.equal(clock(s), '06:00');
  assert.equal(dateStr(s), 'Y1 M1 D2');
  assert.equal(r.minutes, 4 * 60);
  assert.equal(s.energy.value, 100);            // 60 + 56 = 116, capped at 100
});

test('sleep while the menu has the clock paused still works', () => {
  const s = createSystems();
  s.menus.open('menu');
  s.sleep.sleep('nap-60');
  assert.equal(clock(s), '07:00');
  assert.ok(s.time.isPaused);                    // still paused by the menu
  s.menus.close('menu');
});

test('sleep rejects unknown / wrong-mode options', () => {
  const s = createSystems();
  assert.equal(s.sleep.sleep('night'), null);    // it is morning
  assert.equal(s.sleep.sleep('bogus'), null);
});

console.log('Activities');
test('activity advances time by ITS OWN duration (30 / 60 / 240)', () => {
  const s = createSystems();
  s.activities.runInstant('cooking');
  assert.equal(clock(s), '06:30');
  s.activities.runInstant('cleaning');
  assert.equal(clock(s), '07:30');
  s.activities.runInstant('working');
  assert.equal(clock(s), '11:30');
});

test('activity time is never counted twice', () => {
  const s = createSystems();
  const session = s.activities.start('cooking');
  assert.ok(s.time.isPaused, 'clock paused during the minigame');
  runReal(s, 90);                                // minigame takes 90 real seconds
  assert.equal(clock(s), '06:00');               // ...but they are not counted
  const r1 = s.activities.complete(session);
  assert.equal(r1.minutes, 30);
  assert.equal(clock(s), '06:30');
  assert.equal(s.activities.complete(session), null);   // second complete: nothing
  assert.equal(s.activities.cancel(session), false);
  assert.equal(clock(s), '06:30');
  assert.ok(!s.time.isPaused);
});

test('cancel resumes the clock and adds nothing; only one session at a time', () => {
  const s = createSystems();
  const a = s.activities.start('working');
  assert.equal(s.activities.start('cooking'), null);
  assert.equal(s.activities.cancel(a), true);
  assert.equal(clock(s), '06:00');
  assert.ok(!s.time.isPaused);
  assert.ok(s.activities.start('cooking'));
});

test('new activities can be registered with their own time cost', () => {
  const s = createSystems();
  s.activities.register({ id: 'shower', name: 'Shower', durationMinutes: 15 });
  s.activities.runInstant('shower');
  assert.equal(clock(s), '06:15');
  assert.throws(() => s.activities.register({ id: 'bad', name: 'Bad', durationMinutes: 0 }));
  assert.equal(s.activities.runInstant('nope'), null);
});

test('activity inside an open menu: time added, menu keeps the clock paused', () => {
  const s = createSystems();
  s.menus.open('menu');
  s.activities.runInstant('cooking');
  assert.equal(clock(s), '06:30');
  assert.ok(s.time.isPaused);
  s.menus.close('menu');
  assert.ok(!s.time.isPaused);
});

console.log(`\n${passed} passed${process.exitCode ? ', SOME FAILED' : ''}`);
