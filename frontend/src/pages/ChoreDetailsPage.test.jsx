import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import { getOutgoingChoreSwapRequests } from '../services/choreSwapRequests';
import {
  getChoreInstanceDetails,
  setChoreInstanceCompletion,
} from '../services/chores';
import ChoreDetailsPage from './ChoreDetailsPage';
import ChoreSwapRequestPage from './ChoreSwapRequestPage';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'current-user' } }),
}));
vi.mock('../context/HouseholdContext', () => ({
  useHousehold: () => ({ household: { id: 'household-id' } }),
}));
vi.mock('../services/chores', () => ({
  getChoreInstanceDetails: vi.fn(),
  setChoreInstanceCompletion: vi.fn(),
}));
vi.mock('../services/choreSwapRequests', () => ({
  getOutgoingChoreSwapRequests: vi.fn(),
  createChoreSwapRequest: vi.fn(),
}));
vi.mock('../services/leaderboard', () => ({
  getLeaderboard: vi.fn(async () => ({ members: [] })),
}));

beforeEach(() => {
  vi.resetAllMocks();
  getOutgoingChoreSwapRequests.mockResolvedValue({ choreSwapRequests: [] });
});

function openDetails(assigneeId, status = 'assigned') {
  getChoreInstanceDetails.mockResolvedValue({
    instanceId: 'instance-id',
    title: 'Wash dishes',
    assigneeId,
    assigneeName: 'Alex',
    status,
    dueDate: '2026-12-13',
    estimatedDuration: 10,
    recurrenceFrequency: 'one-time',
  });
  render(
    <MemoryRouter initialEntries={['/chores/instance-id']}>
      <Routes>
        <Route path="/chores/:instanceId" element={<ChoreDetailsPage />} />
        <Route
          path="/household/chore-swap-requests/:choreInstanceId"
          element={<ChoreSwapRequestPage />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

test('shows completion errors and uses the saved status for completion and undo', async () => {
  setChoreInstanceCompletion
    .mockRejectedValueOnce(new Error('Please retry.'))
    .mockResolvedValueOnce({ status: 'complete' })
    .mockResolvedValueOnce({ status: 'assigned' });
  const user = userEvent.setup();
  openDetails('current-user');

  const complete = await screen.findByRole('button', { name: 'Mark complete' });
  await user.click(complete);
  expect(await screen.findByRole('alert')).toHaveTextContent('Please retry.');
  await user.click(complete);

  const undo = await screen.findByRole('button', { name: 'Undo completion' });
  expect(screen.queryByRole('alert')).toBeNull();
  expect(setChoreInstanceCompletion).toHaveBeenLastCalledWith(
    'household-id',
    'instance-id',
    true,
  );
  await user.click(undo);
  expect(
    await screen.findByRole('button', { name: 'Mark complete' }),
  ).toBeInTheDocument();
  expect(setChoreInstanceCompletion).toHaveBeenLastCalledWith(
    'household-id',
    'instance-id',
    false,
  );
});

test('omits the completion action for chores assigned to another roommate', async () => {
  openDetails('other-user');
  expect(
    await screen.findByRole('heading', { name: 'Wash dishes' }),
  ).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Mark complete' })).toBeNull();
  expect(screen.queryByRole('link', { name: 'Request swap' })).toBeNull();
  expect(getOutgoingChoreSwapRequests).not.toHaveBeenCalled();
});

test('opens the existing swap form for the displayed assignment', async () => {
  getOutgoingChoreSwapRequests.mockResolvedValue({
    choreSwapRequests: [{ instanceId: 'different-instance' }],
  });
  const user = userEvent.setup();
  openDetails('current-user');

  const link = await screen.findByRole('link', { name: 'Request swap' });
  expect(link.parentElement).toContainElement(
    screen.getByRole('button', { name: 'Mark complete' }),
  );
  expect(link).toHaveAttribute(
    'href',
    '/household/chore-swap-requests/instance-id',
  );
  await user.click(link);
  expect(
    await screen.findByRole('heading', { name: 'Swap Wash dishes' }),
  ).toBeInTheDocument();
  expect(screen.getByText('Due 2026-12-13')).toBeInTheDocument();
});

test('shows a pending request in place of the swap action', async () => {
  getOutgoingChoreSwapRequests.mockResolvedValue({
    choreSwapRequests: [{ instanceId: 'instance-id' }],
  });
  openDetails('current-user');
  expect(await screen.findByRole('status')).toHaveTextContent(
    'Swap request pending',
  );
  expect(screen.queryByRole('link', { name: 'Request swap' })).toBeNull();
});

test('hides the swap action for completed chores', async () => {
  openDetails('current-user', 'complete');
  await screen.findByRole('button', { name: 'Undo completion' });
  expect(screen.queryByRole('link', { name: 'Request swap' })).toBeNull();
  expect(getOutgoingChoreSwapRequests).not.toHaveBeenCalled();
});

test('links to the completion history of the chore', async () => {
  getChoreInstanceDetails.mockResolvedValue({
    instanceId: 'instance-id',
    choreId: 'chore-id',
    title: 'Wash dishes',
    assigneeId: 'other-user',
    assigneeName: 'Alex',
    status: 'assigned',
    dueDate: '2026-12-13',
    estimatedDuration: 10,
    recurrenceFrequency: 'weekly',
  });
  render(
    <MemoryRouter initialEntries={['/chores/instance-id']}>
      <Routes>
        <Route path="/chores/:instanceId" element={<ChoreDetailsPage />} />
      </Routes>
    </MemoryRouter>,
  );

  expect(
    await screen.findByRole('link', { name: 'View completion history' }),
  ).toHaveAttribute('href', '/household/chores/chore-id/history');
});
