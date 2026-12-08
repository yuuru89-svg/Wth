// Calendar: pure date math for the fictional calendar (default 6 months x 28
// days = 168 days/year). It holds no state: give it an absolute day number
// (0 = Year 1, Month 1, Day 1) and it tells you the date. The TimeSystem owns
// the "what day is it now" counter.
//
// Custom month names can be passed in the config or later via setMonthNames().
export default class Calendar {
  constructor({ monthsPerYear = 6, daysPerMonth = 28, startYear = 1, monthNames = [] } = {}) {
    this.monthsPerYear = monthsPerYear;
    this.daysPerMonth = daysPerMonth;
    this.startYear = startYear;
    this.monthNames = [...monthNames];
  }

  get daysPerYear() {
    return this.monthsPerYear * this.daysPerMonth;
  }

  setMonthNames(names) {
    this.monthNames = [...names];
  }

  /** @param {number} month 1-based month number */
  monthName(month) {
    return this.monthNames[month - 1] || `Month ${month}`;
  }

  /**
   * @param {number} dayIndex absolute day, 0 = first day of the game calendar
   * @returns {{dayIndex:number, year:number, month:number, day:number, dayOfYear:number, monthName:string}}
   *          month and day are 1-based.
   */
  fromDayIndex(dayIndex) {
    const i = Math.max(0, Math.floor(dayIndex));
    const yearOffset = Math.floor(i / this.daysPerYear);
    const dayOfYear0 = i % this.daysPerYear;
    const month = Math.floor(dayOfYear0 / this.daysPerMonth) + 1;
    const day = (dayOfYear0 % this.daysPerMonth) + 1;
    return {
      dayIndex: i,
      year: this.startYear + yearOffset,
      month,
      day,
      dayOfYear: dayOfYear0 + 1,
      monthName: this.monthName(month),
    };
  }

  /** "Day 5, Month 2, Year 1" */
  format(date) {
    return `Day ${date.day}, ${date.monthName}, Year ${date.year}`;
  }
}
