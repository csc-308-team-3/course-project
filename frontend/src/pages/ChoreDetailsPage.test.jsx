import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import {
  getChoreInstanceDetails,
  setChoreInstanceCompletion,
} from '../services/chores';
import ChoreDetailsPage from './ChoreDetailsPage';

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

beforeEach(() => {
  vi.resetAllMocks();
});

function openDetails(assigneeId) {
  getChoreInstanceDetails.mockResolvedValue({
    instanceId: 'instance-id',
    title: 'Wash dishes',
    assigneeId,
    assigneeName: 'Alex',
    status: 'assigned',
    estimatedDuration: 10,
    recurrenceFrequency: 'one-time',
  });
  render(
    <MemoryRouter initialEntries={['/chores/instance-id']}>
      <Routes>
        <Route path="/chores/:instanceId" element={<ChoreDetailsPage />} />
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
});
