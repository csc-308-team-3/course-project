import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import ChoreRotationPanel from './ChoreRotationPanel';

function showPanel(fetch) {
  vi.stubGlobal('fetch', fetch);
  const onAssignmentsGenerated = vi.fn();
  render(
    <ChoreRotationPanel
      household={{ id: 'house-1', members: ['avery', 'sam'] }}
      user={{ id: 'avery', name: 'Avery' }}
      onAssignmentsGenerated={onAssignmentsGenerated}
    />,
  );
  return {
    user: userEvent.setup(),
    onAssignmentsGenerated,
    submit: screen.getByRole('button', { name: 'Generate assignments' }),
    start: screen.getByLabelText('Start date'),
    end: screen.getByLabelText('End date'),
  };
}

afterEach(() => vi.unstubAllGlobals());

test('validates the selected date range before asking for assignments', async () => {
  const fetch = vi.fn();
  const { user, submit, start, end } = showPanel(fetch);
  fireEvent.change(start, { target: { value: '' } });
  await user.click(submit);
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Choose both a start date and an end date.',
  );
  fireEvent.change(start, { target: { value: '2026-12-14' } });
  fireEvent.change(end, { target: { value: '2026-12-07' } });
  await user.click(submit);
  expect(screen.getByRole('alert')).toHaveTextContent(
    'The start date must be on or before the end date.',
  );
  expect(fetch).not.toHaveBeenCalled();
});

test('displays generated assignments and skipped chores after retrying a failed request', async () => {
  const result = {
    generatedCount: 3,
    generatedAssignments: [
      { id: 'a', title: 'Dishes', dueDate: '2026-12-07', assigneeId: 'avery' },
      { id: 'b', title: 'Trash', dueDate: '2026-12-08', assigneeId: 'sam' },
      {
        id: 'c',
        title: 'Laundry',
        dueDate: '2026-12-09',
        assigneeId: 'new-member',
      },
    ],
    skippedChores: [{ id: 'd' }],
  };
  const fetch = vi
    .fn()
    .mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce(new Response(JSON.stringify(result)))
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          generatedCount: 1,
          generatedAssignments: result.generatedAssignments.slice(0, 1),
          skippedChores: [],
        }),
      ),
    );
  const { user, submit, start, end, onAssignmentsGenerated } = showPanel(fetch);
  fireEvent.change(start, { target: { value: '2026-12-07' } });
  fireEvent.change(end, { target: { value: '2026-12-14' } });
  await user.click(submit);
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Unable to generate upcoming chore assignments.',
  );
  expect(onAssignmentsGenerated).not.toHaveBeenCalled();
  await user.click(submit);
  expect(await screen.findByRole('status')).toHaveTextContent(
    'Generated 3 upcoming assignments.',
  );
  expect(screen.getByText(/Avery \(You\)/)).toBeVisible();
  expect(screen.getByText(/Roommate 2/)).toBeVisible();
  expect(screen.getByText(/Household member/)).toBeVisible();
  expect(
    screen.getByText(/Some recurring chores could not be scheduled/),
  ).toBeVisible();
  expect(onAssignmentsGenerated).toHaveBeenCalledTimes(1);
  await user.click(submit);
  expect(await screen.findByRole('status')).toHaveTextContent(
    'Generated 1 upcoming assignment.',
  );
  expect(
    screen.queryByText(/Some recurring chores could not be scheduled/),
  ).not.toBeInTheDocument();
});
