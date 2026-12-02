// The season calendar and weather: four seasons of four days each, a day clock with
// a sun arc, and a daily weather roll that bends growth and drying.

import { DAY_SECONDS, DAYS_PER_SEASON, SEASONS, WEATHERS } from './config.js';

export function seasonIndexForDay(day) {
  return Math.floor((day - 1) / DAYS_PER_SEASON) % SEASONS.length;
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

export function yearForDay(day) {
  return Math.floor((day - 1) / (DAYS_PER_SEASON * SEASONS.length)) + 1;
}

export function createCalendar(rng) {
  let day = 1;
  let dayTime = 0;
  let weatherKey = 'sunny';

  function rollWeather(seasonIdx) {
    const roll = rng.next();
    if (seasonIdx === 3) return roll < 0.4 ? 'sunny' : roll < 0.7 ? 'breeze' : 'rain';
    if (seasonIdx === 1) return roll < 0.45 ? 'sunny' : roll < 0.7 ? 'drought' : roll < 0.88 ? 'breeze' : 'rain';
    return roll < 0.5 ? 'sunny' : roll < 0.72 ? 'rain' : roll < 0.9 ? 'breeze' : 'drought';
  }

  return {
    reset() {
      day = 1;
      dayTime = 0;
      weatherKey = rollWeather(0);
    },
    get day() {
      return day;
    },
    get dayTime() {
      return dayTime;
    },
    get dayProgress() {
      return Math.min(dayTime / DAY_SECONDS, 1);
    },
    get season() {
      return SEASONS[seasonIndexForDay(day)];
    },
    get seasonIndex() {
      return seasonIndexForDay(day);
    },
    get dayInSeason() {
      return dayInSeason(day);
    },
    get year() {
      return yearForDay(day);
    },
    get weather() {
      return WEATHERS[weatherKey];
    },
    get weatherKey() {
      return weatherKey;
    },
    /** Advance the clock; returns 'day' when a new day begins, 'season' on a season turn, else null. */
    update(dt) {
      dayTime += dt;
      if (dayTime < DAY_SECONDS) return null;
      dayTime -= DAY_SECONDS;
      const before = seasonIndexForDay(day);
      day += 1;
      weatherKey = rollWeather(seasonIndexForDay(day));
      return seasonIndexForDay(day) !== before ? 'season' : 'day';
    },
    /** Sun position across the sky for the day arc, 0 at dawn to 1 at dusk. */
    sunPosition() {
      const t = this.dayProgress;
      return { x: 90 + t * 780, y: 118 - Math.sin(t * Math.PI) * 74 };
    },
  };
}
