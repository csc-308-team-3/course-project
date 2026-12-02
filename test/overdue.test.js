const { isOverdue, findOverdueInstances } = require('../server/utils/overdue');

// Fixed "current time" so the tests never depend on the real clock.
const now = new Date('2026-11-04T12:00:00Z');
// A chore that was due yesterday morning and isn't finished.
const base = { due_date: '2026-11-03', due_time: '09:00:00', status: 'due' };

describe('isOverdue', () => {
  // The main case: due date has passed and the chore isn't done.
  test('past-due incomplete chore is overdue', () => {
    expect(isOverdue(base, now)).toBe(true);
  });

  // Finished chores must never land on the Board of Shame, whether they
  // are marked by status or only by a completed_at timestamp.
  test('completed chore is never overdue', () => {
    expect(isOverdue({ ...base, status: 'complete' }, now)).toBe(false);
    expect(
      isOverdue({ ...base, completed_at: '2026-11-03T08:00:00Z' }, now),
    ).toBe(false);
  });

  // A chore due later isn't overdue yet, and bad data shouldn't be
  // flagged or crash the check.
  test('future chore and malformed dates are not overdue', () => {
    expect(isOverdue({ ...base, due_date: '2026-11-05' }, now)).toBe(false);
    expect(isOverdue({ ...base, due_date: 'nope' }, now)).toBe(false);
  });
});

describe('isOverdue edge cases', () => {
  // The exact due moment is not late yet; one minute after it is.
  test('becomes overdue only after the due time has passed', () => {
    const dueNow = { ...base, due_date: '2026-11-04', due_time: '12:00:00' };
    const dueMinuteAgo = { ...dueNow, due_time: '11:59:00' };

    expect(isOverdue(dueNow, now)).toBe(false);
    expect(isOverdue(dueMinuteAgo, now)).toBe(true);
  });

  // Both spellings of the finished status are treated as done.
  test("treats the 'completed' status as finished", () => {
    expect(isOverdue({ ...base, status: 'completed' }, now)).toBe(false);
  });

  // Statuses other than complete/completed still count as unfinished.
  test('other statuses such as assigned are still overdue', () => {
    expect(isOverdue({ ...base, status: 'assigned' }, now)).toBe(true);
  });

  // Times saved without seconds (HH:MM) are read the same way.
  test('accepts due times without seconds', () => {
    expect(isOverdue({ ...base, due_time: '09:00' }, now)).toBe(true);
  });

  // Due times are compared in UTC, so a late-evening UTC due time on the
  // current day is not overdue yet.
  test('compares due times in UTC', () => {
    const laterToday = { ...base, due_date: '2026-11-04', due_time: '23:00' };

    expect(isOverdue(laterToday, now)).toBe(false);
  });
});

describe('findOverdueInstances', () => {
  // The list version keeps only the overdue rows and drops the rest.
  test('returns only the overdue instances', () => {
    const future = { ...base, due_date: '2026-11-10' };

    expect(findOverdueInstances([base, future], now)).toEqual([base]);
  });
});
