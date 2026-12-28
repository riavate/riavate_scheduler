/**
 * Push title + body from Hair Check weeklyCalendar steps.
 * Aligned with riavate_backend calendar types (hairQuizCalendar.service.js) and HAIR_CHECK_ROUTINE_SPEC reminders.
 */

const MORNING_PRIORITY = [
  'wash',
  'scalp_mask',
  'lengths_mask',
  'leave_in',
  'supplement',
];

const EVENING_PRIORITY = [
  'mi',
  'pre_wash_oil',
  'serum',
  'red_light',
  'scalp_tonic',
  'leave_in',
  'edge_balm',
];

/** @type {Record<string, { title: string, body: (step: object) => string }>} */
const STEP_COPY = {
  wash: {
    title: 'Hair wash day',
    body: (step) => {
      if (step.label?.includes('micro-infusion')) {
        return 'Wash your hair this morning before your micro-infusion treatment tonight.';
      }
      if (step.label?.includes('lengths')) {
        return 'Wash day — focus on your lengths today as in your plan.';
      }
      return 'Today is your hair wash day. Shampoo and condition as set in your routine.';
    },
  },
  scalp_mask: {
    title: 'Scalp mask',
    body: () => 'Apply your scalp mask after shampoo and before conditioner.',
  },
  lengths_mask: {
    title: 'Lengths mask',
    body: (step) => step.label?.includes('alternate')
      ? 'Use your lengths mask after your scalp mask (alternate if your hair feels heavy).'
      : 'Apply your lengths mask on wash day as planned.',
  },
  supplement: {
    title: 'Morning supplement',
    body: () => 'Take your routine supplement with breakfast.',
  },
  leave_in: {
    title: 'Leave-in care',
    body: (step) => (step.label?.includes('towel-dried')
      ? 'Apply leave-in to towel-dried lengths this evening.'
      : 'Apply leave-in moisture to your lengths this morning.'),
  },
  mi: {
    title: 'Micro-infusion tonight',
    body: () => 'Apply micro-infusion to a dry scalp. If your scalp is sore, broken, very flaky or you coloured in the last 48 hours, skip tonight.',
  },
  serum: {
    title: 'Energising serum',
    body: (step) => (step.label?.includes('dry')
      ? 'Apply energising serum once your scalp is completely dry.'
      : 'Time for your energising serum — follow your evening routine.'),
  },
  red_light: {
    title: 'Red light session',
    body: () => 'Your red light session is scheduled for tonight.',
  },
  scalp_tonic: {
    title: 'Scalp tonic',
    body: () => 'Apply your soothing scalp tonic this evening.',
  },
  pre_wash_oil: {
    title: 'Pre-wash oil',
    body: () => 'Apply pre-wash oil 30–60 minutes before tomorrow\'s shampoo.',
  },
  edge_balm: {
    title: 'Edge balm',
    body: () => 'Apply edge balm to your hairline and edges tonight.',
  },
};

function pickPrimaryStep(steps, period) {
  if (!steps?.length) {
    return null;
  }
  const order = period === 'morning' ? MORNING_PRIORITY : EVENING_PRIORITY;
  for (const type of order) {
    const found = steps.find((s) => s.type === type);
    if (found) {
      return found;
    }
  }
  return steps[0];
}

function copyForStep(step) {
  const def = STEP_COPY[step.type];
  if (!def) {
    const fallback = step.label || 'Open the app for today\'s steps.';
    return {
      title: 'Your routine',
      body: () => fallback,
    };
  }
  return {
    title: def.title,
    body: def.body,
  };
}

function formatAlsoLine(period, steps, primary) {
  const others = steps.filter((s) => s.type !== primary.type || s.label !== primary.label);
  if (!others.length) {
    return '';
  }

  const fragments = others.map((s) => {
    const line = copyForStep(s).body(s);
    return line.replace(/\.$/, '');
  });

  if (fragments.length === 1) {
    return ` Also: ${fragments[0]}.`;
  }
  return ` Also today: ${fragments.join('; ')}.`;
}

/**
 * @param {'morning'|'evening'} period
 * @param {{ morning?: object, evening?: object, notes?: string[] }|null} today
 * @param {{ hasQuiz?: boolean }} [opts]
 */
function buildRoutineNotificationMessage(period, today, opts = {}) {
  const generic = {
    morning: {
      title: 'Good morning',
      body: opts.hasQuiz === false
        ? 'Complete your Hair Check to get personalised daily reminders.'
        : 'Start your morning routine — open the app for today\'s steps.',
    },
    evening: {
      title: 'Good evening',
      body: opts.hasQuiz === false
        ? 'Complete your Hair Check to unlock your evening routine plan.'
        : 'Start your evening routine — open the app for today\'s steps.',
    },
  };

  if (!today) {
    return {
      ...generic[period],
      stepCount: 0,
      primaryType: null,
      stepTypes: [],
    };
  }

  const slot = period === 'morning' ? today.morning : today.evening;
  const steps = slot?.steps || [];

  if (!steps.length) {
    const rest = period === 'morning'
      ? {
        title: 'Good morning',
        body: today.notes?.length
          ? `No morning steps today. ${today.notes[0]}`
          : 'No morning treatments scheduled — check your week in the app.',
      }
      : {
        title: 'Good evening',
        body: today.notes?.length
          ? `No evening steps tonight. ${today.notes[0]}`
          : 'Nothing scheduled this evening — enjoy your rest or review your plan.',
      };

    return {
      ...rest,
      stepCount: 0,
      primaryType: null,
      stepTypes: [],
    };
  }

  const primary = pickPrimaryStep(steps, period);
  const primaryCopy = copyForStep(primary);
  let body = primaryCopy.body(primary);

  if (steps.length > 1) {
    body += formatAlsoLine(period, steps, primary);
  }

  if (period === 'evening' && today.notes?.length) {
    const note = today.notes.find((n) => typeof n === 'string' && n.length > 0);
    if (note && !body.includes(note.slice(0, 20))) {
      body += ` Note: ${note}`;
    }
  }

  return {
    title: primaryCopy.title,
    body,
    stepCount: steps.length,
    primaryType: primary.type,
    stepTypes: steps.map((s) => s.type),
    primaryStepLabel: primary.label || null,
  };
}

module.exports = {
  buildRoutineNotificationMessage,
  pickPrimaryStep,
  STEP_COPY,
};