import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useAuth } from '../context/AuthContext';
import { useHousehold } from '../context/HouseholdContext';
import AwardsPage from './AwardsPage';
import BoardOfShamePage from './BoardOfShamePage';

vi.mock('../context/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('../context/HouseholdContext', () => ({ useHousehold: vi.fn() }));

const member = { id: 'avery', householdId: 'house-1' };

function showReport(page, payload, status = 200) {
  const fetch = vi.fn(
    async () => new Response(JSON.stringify(payload), { status }),
  );
  vi.stubGlobal('fetch', fetch);
  render(<MemoryRouter>{page}</MemoryRouter>);
  return fetch;
}

beforeEach(() => {
  useAuth.mockReturnValue({ user: member });
  useHousehold.mockReturnValue({ household: null });
});

afterEach(() => vi.unstubAllGlobals());

test('invites users without a household to join before showing awards', () => {
  useAuth.mockReturnValue({ user: { ...member, householdId: null } });
  const fetch = showReport(<AwardsPage />);
  expect(
    screen.getByRole('link', { name: 'Join a household' }),
  ).toHaveAttribute('href', '/no-household');
  expect(fetch).not.toHaveBeenCalled();
});

test('shows the current score and ranked roommates from the leaderboard response', async () => {
  const fetch = showReport(<AwardsPage />, {
    householdName: 'House A',
    members: [
      { id: 'sam', name: 'Sam Avery', rank: 1, points: 150 },
      { id: 'avery', name: 'Avery Clark', rank: 2, points: 100 },
      { id: 'rob', name: 'Rob', rank: 4, points: 30 },
    ],
  });
  expect(screen.getByText(/Loading leaderboard/)).toBeVisible();
  expect(await screen.findByText('50 points from first place')).toBeVisible();
  expect(screen.getByText('100 points')).toBeVisible();
  expect(
    screen
      .getAllByRole('article')
      .map((row) => row.querySelector('strong').textContent),
  ).toEqual(['Sam Avery', 'Avery Clark', 'Rob']);
  expect(fetch).toHaveBeenCalledWith(
    expect.stringMatching(/\/households\/house-1\/leaderboard$/),
    expect.objectContaining({ credentials: 'include' }),
  );
});

test('shows first place for the leading member', async () => {
  showReport(<AwardsPage />, {
    householdName: 'House A',
    members: [{ id: 'avery', name: 'Avery Clark', rank: 1, points: 100 }],
  });
  expect(await screen.findByText('You are in first place!')).toBeVisible();
});

test('shows a leaderboard failure instead of a score', async () => {
  showReport(<AwardsPage />, { error: 'Leaderboard unavailable' }, 500);
  expect(await screen.findByText('Leaderboard unavailable')).toBeVisible();
  expect(screen.queryByText('Your score')).not.toBeInTheDocument();
});

test('counts missed chores by roommate and shows late and open chores', async () => {
  useHousehold.mockReturnValue({ household: { id: 'house-current' } });
  const chores = [
    ['a', 'Dishes', 'avery', 'Avery', null],
    ['b', 'Laundry', 'sam', 'Sam', null],
    ['c', 'Trash', 'avery', 'Avery', '2026-12-09T12:00:00Z'],
    ['d', 'Mop', 'rob', 'Rob', null],
  ].map(([choreInstanceId, title, userId, userName, completedAt]) => ({
    choreInstanceId,
    title,
    userId,
    userName,
    completedAt,
    missedAt: '2026-12-08T12:00:00Z',
  }));
  const fetch = showReport(<BoardOfShamePage />, { missedChores: chores });
  expect(screen.getByText(/Loading board of shame/)).toBeVisible();
  const tally = await screen.findByRole('region', {
    name: 'Missed chores by roommate',
  });
  expect(
    within(tally)
      .getAllByRole('article')
      .map((row) => row.textContent),
  ).toEqual(['2You', '1Rob', '1Sam']);
  expect(screen.getByText(/Done late/)).toBeVisible();
  expect(screen.getAllByText('Still not done')).toHaveLength(3);
  expect(fetch).toHaveBeenCalledWith(
    expect.stringMatching(/\/households\/house-current\/board-of-shame$/),
    expect.objectContaining({ credentials: 'include' }),
  );
});

test('shows the empty board when all chores are on time', async () => {
  showReport(<BoardOfShamePage />, { missedChores: [] });
  expect(
    await screen.findByRole('heading', { name: 'No missed chores' }),
  ).toBeVisible();
});

test('shows the board error and suppresses the empty state when loading fails', async () => {
  showReport(<BoardOfShamePage />, {}, 500);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Unable to load the board of shame.',
  );
  expect(
    screen.queryByRole('heading', { name: 'No missed chores' }),
  ).not.toBeInTheDocument();
});
