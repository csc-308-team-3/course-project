import { beforeEach, expect, test } from 'vitest';
import {
  applySkipTicket,
  getSkipTicketDashboard,
  submitDispute,
  transitionDispute,
} from './skipTickets';

let householdNumber = 0;
let householdId;

beforeEach(() => {
  householdNumber += 1;
  householdId = `test-household-${householdNumber}`;
});

test('enforces the ticket limit after tickets are used', async () => {
  await applySkipTicket(householdId, 'mock-chore-kitchen');
  const afterSecondTicket = await applySkipTicket(
    householdId,
    'mock-chore-trash',
  );

  expect(afterSecondTicket.ticketBalance).toBe(0);

  await expect(
    applySkipTicket(householdId, 'mock-chore-bathroom'),
  ).rejects.toThrow('You have no skip tickets left this cycle.');
});

test('allows only the available number of concurrent ticket uses', async () => {
  const results = await Promise.allSettled([
    applySkipTicket(householdId, 'mock-chore-kitchen'),
    applySkipTicket(householdId, 'mock-chore-trash'),
    applySkipTicket(householdId, 'mock-chore-bathroom'),
  ]);

  expect(
    results.filter((result) => result.status === 'fulfilled'),
  ).toHaveLength(2);
  expect(results.filter((result) => result.status === 'rejected')).toHaveLength(
    1,
  );

  const dashboard = await getSkipTicketDashboard(householdId);
  expect(dashboard.ticketBalance).toBe(0);
  expect(dashboard.eligibleChores).toHaveLength(1);
});

test('keeps ticket balances isolated by household', async () => {
  await applySkipTicket(householdId, 'mock-chore-kitchen');
  const anotherHousehold = `other-${householdId}`;

  const ownDashboard = await getSkipTicketDashboard(householdId);
  const otherDashboard = await getSkipTicketDashboard(anotherHousehold);

  expect(ownDashboard.ticketBalance).toBe(1);
  expect(otherDashboard.ticketBalance).toBe(2);
  expect(otherDashboard.eligibleChores).toHaveLength(3);
});

test('creates a pending dispute and transitions it to approved', async () => {
  const submitted = await submitDispute(householdId, {
    choreId: 'mock-chore-kitchen',
    reason: 'I was not assigned this chore this week.',
  });
  const disputeId = submitted.disputes[0].id;

  expect(submitted.disputes[0].status).toBe('Pending review');

  const reviewed = await transitionDispute(householdId, disputeId, 'Approved');

  expect(reviewed.disputes[0].status).toBe('Approved');
});

test('rejects invalid dispute requests and invalid state transitions', async () => {
  await expect(
    submitDispute(householdId, {
      choreId: 'mock-chore-kitchen',
      reason: 'Too short',
    }),
  ).rejects.toThrow('Add at least 10 characters explaining the dispute.');

  const submitted = await submitDispute(householdId, {
    choreId: 'mock-chore-kitchen',
    reason: 'This task was assigned to the wrong person.',
  });
  const disputeId = submitted.disputes[0].id;

  await expect(
    transitionDispute(`other-${householdId}`, disputeId, 'Approved'),
  ).rejects.toThrow('This dispute does not belong to your household.');

  await expect(
    transitionDispute(householdId, disputeId, 'Pending review'),
  ).rejects.toThrow('A dispute can only be approved or rejected.');

  await transitionDispute(householdId, disputeId, 'Rejected');

  await expect(
    transitionDispute(householdId, disputeId, 'Approved'),
  ).rejects.toThrow('Only pending disputes can be reviewed.');
});
