import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import { createChoreSwapRequest } from '../services/choreSwapRequests';
import { getLeaderboard } from '../services/leaderboard';
import ChoreSwapRequestPage from './ChoreSwapRequestPage';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'sender' } }),
}));
vi.mock('../context/HouseholdContext', () => ({
  useHousehold: () => ({ household: { id: 'household-id' } }),
}));
vi.mock('../services/choreSwapRequests', () => ({
  createChoreSwapRequest: vi.fn(),
}));
vi.mock('../services/leaderboard', () => ({
  getLeaderboard: vi.fn(),
}));

const pageState = {
  chore: { title: 'Wash dishes', dueDate: '2026-12-12' },
};

function openPage(state) {
  render(
    <MemoryRouter
      initialEntries={[
        { pathname: '/household/chore-swap-requests/instance-id', state },
      ]}
    >
      <Routes>
        <Route
          path="/household/chore-swap-requests/:choreInstanceId"
          element={<ChoreSwapRequestPage />}
        />
        <Route path="/household" element={<h1>Household board</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
});

test('keeps the selected roommate after a failed request and submits on retry', async () => {
  getLeaderboard.mockResolvedValue({
    members: [
      { id: 'sender', name: 'Current user' },
      { id: 'recipient', name: 'Roommate' },
    ],
  });
  createChoreSwapRequest
    .mockRejectedValueOnce(new Error('Please retry.'))
    .mockResolvedValueOnce(undefined);
  const user = userEvent.setup();
  openPage(pageState);

  expect(screen.getByText('Loading roommates...')).toBeInTheDocument();
  const recipient = await screen.findByRole('radio', { name: 'Roommate' });
  expect(screen.queryByRole('radio', { name: 'Current user' })).toBeNull();
  const confirm = screen.getByRole('button', { name: 'Confirm request' });
  expect(confirm).toBeDisabled();

  await user.click(recipient);
  await user.click(confirm);
  expect(await screen.findByText('Please retry.')).toBeInTheDocument();
  expect(recipient).toBeChecked();
  await user.click(confirm);

  expect(
    await screen.findByRole('heading', { name: 'Household board' }),
  ).toBeInTheDocument();
  expect(createChoreSwapRequest).toHaveBeenCalledTimes(2);
  expect(createChoreSwapRequest).toHaveBeenLastCalledWith(
    'household-id',
    'instance-id',
    'recipient',
  );
});

test('shows the empty roommate state and allows returning to the board', async () => {
  getLeaderboard.mockResolvedValue({
    members: [{ id: 'sender', name: 'Current user' }],
  });
  const user = userEvent.setup();
  openPage(pageState);
  expect(
    await screen.findByText('No other roommates are available.'),
  ).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(
    await screen.findByRole('heading', { name: 'Household board' }),
  ).toBeInTheDocument();
  expect(createChoreSwapRequest).not.toHaveBeenCalled();
});

test('redirects direct navigation without loading roommate data', async () => {
  openPage();
  expect(
    await screen.findByRole('heading', { name: 'Household board' }),
  ).toBeInTheDocument();
  expect(getLeaderboard).not.toHaveBeenCalled();
});
