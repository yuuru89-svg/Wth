import { TIME, CALENDAR, DAY_PERIODS, ENERGY, SLEEP } from '../config.js';
import { ACTIVITIES } from '../data/activities.js';
import Calendar from './Calendar.js';
import TimeSystem from './TimeSystem.js';
import Energy from './Energy.js';
import RestSystem from './Rest.js';
import SleepSystem from './Sleep.js';
import ActivityTimeSystem from './ActivityTime.js';
import MenuManager from './MenuManager.js';

// Builds the game-wide systems ONCE and wires them together. The result is
// stored on the Phaser game object (game.systems) so every scene shares the
// same clock:
//
//   const { time, calendar, energy, sleep, activities, menus } = this.game.systems;
//
// Later phases (hunger, jobs, NPC schedules...) should be added here too.
export function createSystems() {
  const calendar = new Calendar({
    monthsPerYear: CALENDAR.MONTHS_PER_YEAR,
    daysPerMonth: CALENDAR.DAYS_PER_MONTH,
    startYear: CALENDAR.START_YEAR,
    monthNames: CALENDAR.MONTH_NAMES,
  });

  const time = new TimeSystem({
    calendar,
    periods: DAY_PERIODS,
    startMinuteOfDay: TIME.START_MINUTE_OF_DAY,
    realMinutesPerDay: TIME.REAL_MINUTES_PER_DAY,
    maxFrameDeltaMs: TIME.MAX_FRAME_DELTA_MS,
  });

  const energy = new Energy({
    max: ENERGY.MAX,
    start: ENERGY.START,
    config: ENERGY,
    gameMsPerRealMs: time.gameMsPerRealMs,
  });
  const rest = new RestSystem(energy);
  const sleep = new SleepSystem({ time, energy, config: SLEEP });
  sleep.on('slept', () => rest.stop());               // sleeping ends any rest
  const activities = new ActivityTimeSystem({ time, activities: ACTIVITIES });
  const menus = new MenuManager(time);

  return { calendar, time, energy, rest, sleep, activities, menus };
}
