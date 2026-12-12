import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import SkipTicketsPage from './SkipTicketsPage';

const context = vi.hoisted(() => ({
  auth: {},
  household: {},
}));

const ticketService = vi.hoisted(() => ({
  applySkipTicket: vi.fn(),
  getSkipTicketDashboard: vi.fn(),
  submitDispute: vi.fn(),
}));

vi.mock('../components/Navbar', () => ({
  default: () => <nav aria-label="Main navigation" />,
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => context.auth,
}));

vi.mock('../context/HouseholdContext', () => ({
  useHousehold: () => context.household,
}));

vi.mock('../services/skipTickets', () => ticketService);

const HOUSEHOLD_ID = 'household-1';

function dashboard(overrides = {}) {
  return {
    ticketBalance: 2,
    ticketLimit: 3,
    resetsOn: 'the first day of next month',
    eligibleChores: [
      { id: 'chore-1', title: 'Kitchen cleanup', dueLabel: 'Due today' },
    ],
    disputes: [],
    ...overrides,
  };
}

function renderPage() {
  return render(
    <MemoryRouter>
      <SkipTicketsPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  context.auth = { user: { id: 'user-1', householdId: HOUSEHOLD_ID } };
  context.household = { household: { id: HOUSEHOLD_ID, name: 'Home' } };
  ticketService.getSkipTicketDashboard.mockResolvedValue(dashboard());
  ticketService.applySkipTicket.mockResolvedValue(
    dashboard({
      ticketBalance: 1,
      eligibleChores: [],
    }),
  );
  ticketService.submitDispute.mockResolvedValue(
    dashboard({
      disputes: [
        {
          id: 'dispute-1',
          choreTitle: 'Kitchen cleanup',
          reason: 'I was not assigned this week.',
          status: 'Pending review',
        },
      ],
    }),
  );
});

test('shows the ticket balance, rules, and empty dispute status', async () => {
  renderPage();

  expect(await screen.findByText('2')).toBeInTheDocument();
  expect(screen.getByText('/ 3')).toBeInTheDocument();
  expect(screen.getByText('HOW IT WORKS')).toBeInTheDocument();
  expect(
    screen.getByText('You have not submitted any disputes.'),
  ).toBeInTheDocument();
});

test('requires a selected chore before a skip ticket can be used', async () => {
  const user = userEvent.setup();
  renderPage();

  await screen.findByText('2');
  await user.click(screen.getByRole('button', { name: 'Use skip ticket' }));

  expect(
    screen.getByText('Choose a chore before using a skip ticket.'),
  ).toBeInTheDocument();
  expect(ticketService.applySkipTicket).not.toHaveBeenCalled();
});

test('uses a ticket for the selected household chore', async () => {
  const user = userEvent.setup();
  renderPage();

  await screen.findByText('2');
  await user.selectOptions(
    screen.getAllByLabelText('Assigned chore')[0],
    'chore-1',
  );
  await user.click(screen.getByRole('button', { name: 'Use skip ticket' }));

  await waitFor(() => {
    expect(ticketService.applySkipTicket).toHaveBeenCalledWith(
      HOUSEHOLD_ID,
      'chore-1',
    );
  });
  expect(
    screen.getByText('Your skip ticket was applied to the selected chore.'),
  ).toBeInTheDocument();
});

test('validates and submits a dispute with its pending status', async () => {
  const user = userEvent.setup();
  renderPage();

  await screen.findByText('2');
  await user.selectOptions(
    screen.getAllByLabelText('Assigned chore')[1],
    'chore-1',
  );
  await user.type(
    screen.getByLabelText('Why should this be reviewed?'),
    'I was not assigned this week.',
  );
  await user.click(screen.getByRole('button', { name: 'Submit dispute' }));

  await waitFor(() => {
    expect(ticketService.submitDispute).toHaveBeenCalledWith(HOUSEHOLD_ID, {
      choreId: 'chore-1',
      reason: 'I was not assigned this week.',
    });
  });
  expect(screen.getByText('Pending review')).toBeInTheDocument();
});
