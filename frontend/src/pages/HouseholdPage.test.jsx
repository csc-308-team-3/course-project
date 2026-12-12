import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import {
  cancelChoreSwapRequest,
  getIncomingChoreSwapRequests,
  getOutgoingChoreSwapRequests,
  respondToChoreSwapRequest,
} from '../services/choreSwapRequests';
import HouseholdPage from './HouseholdPage';

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'current-user' } }),
}));
vi.mock('../context/HouseholdContext', () => ({
  useHousehold: () => ({ household: { id: 'home', name: 'Home' } }),
}));
vi.mock('../components/Navbar', () => ({ default: () => null }));
vi.mock('../components/household/WeeklyAnnouncement', () => ({
  default: ({ weekStart }) => (
    <output aria-label="Announcement week">{weekStart}</output>
  ),
}));
vi.mock('../services/choreSwapRequests', () => ({
  cancelChoreSwapRequest: vi.fn(),
  getIncomingChoreSwapRequests: vi.fn(),
  getOutgoingChoreSwapRequests: vi.fn(),
  respondToChoreSwapRequest: vi.fn(),
}));

const incoming = {
  id: 'incoming',
  requesterName: 'Roommate',
  choreTitle: 'Wash dishes',
  dueDate: '2026-12-12',
};
const noRequests = { choreSwapRequests: [] };

function chore(id, title) {
  return { id, title, dueDate: '2026-12-12' };
}

function openBoard() {
  render(
    <MemoryRouter>
      <HouseholdPage />
    </MemoryRouter>,
  );
  return userEvent.setup();
}

beforeEach(() => {
  vi.resetAllMocks();
  getIncomingChoreSwapRequests.mockResolvedValue(noRequests);
  getOutgoingChoreSwapRequests.mockResolvedValue(noRequests);
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        roommates: [
          {
            id: 'current-user',
            name: 'Current user',
            chores: {
              todo: [chore('own', 'Take out trash')],
              due: [],
              complete: [chore('done', 'Clean counters')],
            },
          },
          {
            id: 'roommate',
            name: 'Roommate',
            chores: { todo: [chore('other', 'Vacuum')], due: [], complete: [] },
          },
        ],
      }),
    }),
  );
});

test.each([
  ['Accept', 'accept'],
  ['Deny', 'decline'],
])(
  '%s submits the response and reloads the request list and board',
  async (label, action) => {
    getIncomingChoreSwapRequests.mockResolvedValueOnce({
      choreSwapRequests: [incoming],
    });
    respondToChoreSwapRequest.mockResolvedValueOnce({});
    const user = openBoard();

    await user.click(await screen.findByRole('button', { name: label }));

    expect(respondToChoreSwapRequest).toHaveBeenCalledExactlyOnceWith(
      'home',
      'incoming',
      action,
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('heading', { name: 'Wash dishes' }),
      ).not.toBeInTheDocument();
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(getOutgoingChoreSwapRequests).toHaveBeenCalledTimes(2);
    });
  },
);

test('shows the stale-request error and removes the obsolete action after refresh', async () => {
  getIncomingChoreSwapRequests.mockResolvedValueOnce({
    choreSwapRequests: [incoming],
  });
  const error = 'This chore swap request is no longer valid.';
  respondToChoreSwapRequest.mockRejectedValueOnce(new Error(error));
  const user = openBoard();

  await user.click(await screen.findByRole('button', { name: 'Accept' }));

  expect(await screen.findByText(error)).toBeVisible();
  await waitFor(() => {
    expect(
      screen.queryByRole('button', { name: 'Accept' }),
    ).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

test('offers a swap only for the current roommate’s incomplete chore', async () => {
  openBoard();

  for (const name of ['Take out trash', 'Clean counters', 'Vacuum']) {
    expect(await screen.findByRole('heading', { name })).toBeVisible();
  }
  const swap = screen.getByRole('button', { name: 'Swap chore' });
  expect(swap.parentElement).toHaveTextContent('Take out trash');
});

test('cancelling an outgoing request restores the swap action', async () => {
  getOutgoingChoreSwapRequests.mockResolvedValueOnce({
    choreSwapRequests: [{ id: 'outgoing', instanceId: 'own' }],
  });
  cancelChoreSwapRequest.mockResolvedValueOnce({});
  const user = openBoard();

  await user.click(
    await screen.findByRole('button', { name: 'Cancel request' }),
  );

  expect(cancelChoreSwapRequest).toHaveBeenCalledExactlyOnceWith(
    'home',
    'outgoing',
  );
  expect(
    await screen.findByRole('button', { name: 'Swap chore' }),
  ).toBeVisible();
  expect(screen.queryByText('Request pending')).not.toBeInTheDocument();
});

test('selecting a distant week loads its board and updates the announcement week', async () => {
  const user = userEvent.setup();

  render(
    <MemoryRouter
      initialEntries={[
        {
          pathname: '/household',
          state: { weekStart: '2026-12-28' },
        },
      ]}
    >
      <HouseholdPage />
    </MemoryRouter>,
  );

  await screen.findByRole('heading', { name: 'Take out trash' });

  await user.click(screen.getByRole('button', { name: /Choose a week/ }));
  await user.keyboard('{PageDown}{Enter}');

  await waitFor(() => {
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining(
        '/api/households/home/chore-board?weekStart=2027-03-22',
      ),
      { credentials: 'include' },
    );
  });

  expect(screen.getByLabelText('Announcement week')).toHaveTextContent(
    '2027-03-22',
  );
});
