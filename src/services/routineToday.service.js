const HairQuizSubmission = require('../models/hairQuizSubmission.model');
const {
  WEEKDAYS,
  weekdayIndexInZone,
  zonedParts,
} = require('../utils/reminderTime');

function summarizeSteps(steps = []) {
  if (!steps.length) {
    return { stepCount: 0, steps: [], notifyLabel: null };
  }

  return {
    stepCount: steps.length,
    steps,
    notifyLabel: steps[0].label,
  };
}

function buildTodayRoutine(weeklyCalendar, timezone, now = new Date()) {
  if (!weeklyCalendar?.days?.length) {
    return null;
  }

  const dayIndex = weekdayIndexInZone(timezone, now);
  const day = weeklyCalendar.days[dayIndex];
  if (!day) {
    return null;
  }

  const parts = zonedParts(now, timezone);
  const pad = (n) => String(n).padStart(2, '0');

  return {
    dateLocal: `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`,
    weekday: WEEKDAYS[dayIndex],
    dayIndex,
    morning: summarizeSteps(day.morning || []),
    evening: summarizeSteps(day.evening || []),
    notes: day.notes || [],
  };
}

async function loadWeeklyCalendar(schedule) {
  if (schedule.hairQuizSubmissionId) {
    const linked = await HairQuizSubmission.findById(schedule.hairQuizSubmissionId).lean();
    if (linked?.analysis?.weeklyCalendar) {
      return linked.analysis.weeklyCalendar;
    }
  }

  const query = {
    status: 'completed',
    'analysis.weeklyCalendar': { $ne: null },
  };

  const byUser = await HairQuizSubmission.findOne({
    ...query,
    user: schedule.user,
  })
    .sort({ createdAt: -1 })
    .lean();

  if (byUser?.analysis?.weeklyCalendar) {
    return byUser.analysis.weeklyCalendar;
  }

  if (schedule.email) {
    const byEmail = await HairQuizSubmission.findOne({
      ...query,
      email: schedule.email,
    })
      .sort({ createdAt: -1 })
      .lean();

    return byEmail?.analysis?.weeklyCalendar || null;
  }

  return null;
}

function buildPushCopy(period, today) {
  const genericMorning = 'Start your morning routine';
  const genericEvening = 'Start your evening routine';

  if (!today) {
    return {
      title: period === 'morning' ? 'Good morning' : 'Good evening',
      body: period === 'morning' ? genericMorning : genericEvening,
      stepCount: 0,
    };
  }

  const slot = period === 'morning' ? today.morning : today.evening;
  const body = slot.notifyLabel
    || (period === 'morning' ? genericMorning : genericEvening);

  return {
    title: period === 'morning' ? 'Morning routine' : 'Evening routine',
    body,
    stepCount: slot.stepCount,
  };
}

module.exports = {
  buildTodayRoutine,
  loadWeeklyCalendar,
  buildPushCopy,
};