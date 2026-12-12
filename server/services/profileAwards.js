const completionMilestones = [
  { id: 'first-chore', name: 'The First of Many', target: 1 },
  { id: 'ten-chores', name: 'Helping Hand', target: 10 },
  { id: 'twenty-five-chores', name: 'Household Hero', target: 25 },
];

function hasFullWeek(completionTimes) {
  const weeks = new Map();

  for (const timestamp of completionTimes) {
    if (!timestamp) continue;

    const day = new Date(timestamp);
    const weekday = (day.getUTCDay() + 6) % 7;
    day.setUTCDate(day.getUTCDate() - weekday);
    const monday = day.toISOString().slice(0, 10);

    const days = weeks.get(monday) ?? new Set();
    days.add(weekday);
    if (days.size === 7) return true;
    weeks.set(monday, days);
  }

  return false;
}

function getProfileAwards({
  completedChoreCount,
  completionTimes,
  householdId,
  householdJoinedAt,
  acceptedSwap,
  declinedSwap,
}) {
  return [
    ...completionMilestones.map(({ id, name, target }) => ({
      id,
      name,
      description:
        target === 1
          ? 'Complete your first chore.'
          : `Complete ${target} chores.`,
      unlocked: completedChoreCount >= target,
      progress: { current: Math.min(completedChoreCount, target), target },
    })),
    {
      id: 'full-week',
      name: 'Full Week',
      description:
        'Complete at least one chore each day of a Monday–Sunday week (UTC).',
      unlocked: hasFullWeek(completionTimes),
    },
    {
      id: 'household-member',
      name: 'Roommate',
      description: 'Create or join a household.',
      unlocked: Boolean(householdId || householdJoinedAt),
    },
    {
      id: 'accept-swap',
      name: 'Swap Teammate',
      description: 'Accept an incoming chore swap request.',
      unlocked: acceptedSwap,
    },
    {
      id: 'decline-swap',
      name: 'Boundaries',
      description: 'Decline an incoming chore swap request.',
      unlocked: declinedSwap,
    },
  ];
}

module.exports = { getProfileAwards };
