/** Shared with riavate_backend — keep in sync when timezone helpers change. */

const WEEKDAYS = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

const SHORT_WEEKDAYS = {
  sun: 'sunday',
  mon: 'monday',
  tue: 'tuesday',
  wed: 'wednesday',
  thu: 'thursday',
  fri: 'friday',
  sat: 'saturday',
};

function zonedParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
    hourCycle: 'h23',
  }).formatToParts(date);

  const value = (type) => parts.find((part) => part.type === type).value;
  let hour = Number(value('hour'));

  if (hour === 24) {
    hour = 0;
  }

  return {
    year: Number(value('year')),
    month: Number(value('month')),
    day: Number(value('day')),
    hour,
    minute: Number(value('minute')),
    weekday: SHORT_WEEKDAYS[value('weekday').slice(0, 3).toLowerCase()],
  };
}

function zonedTimeToUtc(year, month, day, hour, minute, timeZone) {
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute));
  const parts = zonedParts(guess, timeZone);
  const rendered = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  const wanted = Date.UTC(year, month - 1, day, hour, minute);

  return new Date(guess.getTime() + (wanted - rendered));
}

function addDays(year, month, day, days) {
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);

  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

function parseTime(time) {
  const [hour, minute] = time.split(':').map(Number);
  return { hour, minute };
}

function minutesOfDay(hour, minute) {
  return (hour * 60) + minute;
}

function nextDailyRunAt(time, timeZone, now = new Date()) {
  const { hour, minute } = parseTime(time);
  const nowParts = zonedParts(now, timeZone);
  const nowMinutes = minutesOfDay(nowParts.hour, nowParts.minute);
  const targetMinutes = minutesOfDay(hour, minute);
  let daysAhead = 0;

  if (nowMinutes >= targetMinutes) {
    daysAhead = 1;
  }

  const date = addDays(nowParts.year, nowParts.month, nowParts.day, daysAhead);
  return zonedTimeToUtc(date.year, date.month, date.day, hour, minute, timeZone);
}

function nextRunAt(day, time, timeZone, now = new Date()) {
  const { hour, minute } = parseTime(time);
  const nowParts = zonedParts(now, timeZone);
  const todayIndex = WEEKDAYS.indexOf(nowParts.weekday);
  const targetIndex = WEEKDAYS.indexOf(day);
  let daysAhead = (targetIndex - todayIndex + 7) % 7;
  const reminderMinutes = minutesOfDay(hour, minute);
  const nowMinutes = minutesOfDay(nowParts.hour, nowParts.minute);

  if (daysAhead === 0 && nowMinutes >= reminderMinutes) {
    daysAhead = 7;
  }

  const date = addDays(nowParts.year, nowParts.month, nowParts.day, daysAhead);
  return zonedTimeToUtc(date.year, date.month, date.day, hour, minute, timeZone);
}

function localDateKey(timeZone, now = new Date()) {
  const parts = zonedParts(now, timeZone);
  const pad = (n) => String(n).padStart(2, '0');
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

function weekdayIndexInZone(timeZone, now = new Date()) {
  const parts = zonedParts(now, timeZone);
  return WEEKDAYS.indexOf(parts.weekday);
}

function localDateKeyForInstant(instant, timeZone) {
  return localDateKey(timeZone, instant);
}

module.exports = {
  WEEKDAYS,
  zonedParts,
  nextDailyRunAt,
  nextRunAt,
  localDateKey,
  localDateKeyForInstant,
  weekdayIndexInZone,
  parseTime,
};