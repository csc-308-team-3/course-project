const dashboards = new Map();

function createDashboard(householdId) {
  return {
    householdId,
    ticketBalance: 2,
    ticketLimit: 3,
    resetsOn: 'the first day of next month',
    eligibleChores: [
      {
        id: 'mock-chore-kitchen',
        title: 'Kitchen cleanup',
        dueLabel: 'Due today',
      },
      {
        id: 'mock-chore-trash',
        title: 'Take out the trash',
        dueLabel: 'Due tomorrow',
      },
    ],
    disputes: [],
  };
}

function dashboardFor(householdId) {
  if (!householdId) {
    throw new Error('Choose a household before managing skip tickets.');
  }

  if (!dashboards.has(householdId)) {
    dashboards.set(householdId, createDashboard(householdId));
  }

  return dashboards.get(householdId);
}

function cloneDashboard(dashboard) {
  return {
    ...dashboard,
    eligibleChores: [...dashboard.eligibleChores],
    disputes: [...dashboard.disputes],
  };
}

// Temporary mocked contract until the skip-ticket backend endpoints are available.
export async function getSkipTicketDashboard(householdId) {
  return cloneDashboard(dashboardFor(householdId));
}

export async function useSkipTicket(householdId, choreId) {
  const dashboard = dashboardFor(householdId);
  const chore = dashboard.eligibleChores.find((item) => item.id === choreId);

  if (!chore) {
    throw new Error('Choose one of your eligible chores to skip.');
  }

  if (dashboard.ticketBalance === 0) {
    throw new Error('You have no skip tickets left this cycle.');
  }

  dashboard.ticketBalance -= 1;
  dashboard.eligibleChores = dashboard.eligibleChores.filter(
    (item) => item.id !== choreId,
  );

  return cloneDashboard(dashboard);
}

export async function submitDispute(householdId, { choreId, reason }) {
  const dashboard = dashboardFor(householdId);
  const trimmedReason = reason.trim();
  const chore = dashboard.eligibleChores.find((item) => item.id === choreId);

  if (!chore) {
    throw new Error('Choose one of your eligible chores before submitting a dispute.');
  }

  if (trimmedReason.length < 10) {
    throw new Error('Add at least 10 characters explaining the dispute.');
  }

  dashboard.disputes.unshift({
    id: `mock-dispute-${Date.now()}`,
    choreTitle: chore.title,
    reason: trimmedReason,
    status: 'Pending review',
  });

  return cloneDashboard(dashboard);
}
