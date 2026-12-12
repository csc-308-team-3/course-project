import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import WeeklyAnnouncement from './WeeklyAnnouncement';

const weekStart = '2026-12-07';
const announcementUrl = '/api/households/house-1/announcements';
const weekUrl = `${announcementUrl}?weekStart=${weekStart}`;

function answer(status, data) {
  return new Response(data === undefined ? null : JSON.stringify(data), {
    status,
  });
}

function showAnnouncement(fetch) {
  vi.stubGlobal('fetch', fetch);
  const view = render(
    <WeeklyAnnouncement householdId="house-1" weekStart={weekStart} />,
  );
  return { ...view, user: userEvent.setup() };
}

afterEach(() => vi.unstubAllGlobals());

test('adds an announcement, retains the draft on failure, and cancels edits', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(answer(200, { announcement: null }))
    .mockResolvedValueOnce(answer(400, {}))
    .mockResolvedValueOnce(
      answer(200, { announcement: { message: 'Trash pickup Friday' } }),
    );
  const { user } = showAnnouncement(fetch);
  expect(screen.getByText('Loading announcement...')).toBeVisible();
  await user.click(
    await screen.findByRole('button', { name: /add announcement/i }),
  );
  const input = screen.getByRole('textbox', { name: 'Weekly announcement' });
  await user.type(input, ' Trash pickup Friday ');
  const save = screen.getByRole('button', { name: 'Save' });
  await user.click(save);
  expect(
    await screen.findByText('Unable to save the announcement.'),
  ).toBeVisible();
  expect(input).toHaveValue(' Trash pickup Friday ');
  await user.click(save);
  expect(
    await screen.findByRole('heading', { name: 'Trash pickup Friday' }),
  ).toBeVisible();
  expect(fetch).toHaveBeenLastCalledWith(
    expect.stringContaining(announcementUrl),
    expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify({ weekStart, message: 'Trash pickup Friday' }),
    }),
  );

  await user.click(screen.getByRole('button', { name: 'Edit announcement' }));
  await user.clear(
    screen.getByRole('textbox', { name: 'Weekly announcement' }),
  );
  await user.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(
    screen.getByRole('heading', { name: 'Trash pickup Friday' }),
  ).toBeVisible();
});

test('keeps an announcement until a clear request succeeds', async () => {
  let finishClear;
  const pending = new Promise((resolve) => {
    finishClear = resolve;
  });
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      answer(200, { announcement: { message: 'Trash pickup Friday' } }),
    )
    .mockResolvedValueOnce(answer(500, {}))
    .mockReturnValueOnce(pending);
  const { user } = showAnnouncement(fetch);
  await user.click(
    await screen.findByRole('button', { name: 'Edit announcement' }),
  );
  const clear = screen.getByRole('button', { name: 'Clear' });
  await user.click(clear);
  const dialog = screen.getByRole('dialog', { name: 'Clear announcement?' });
  await user.click(within(dialog).getByRole('button', { name: 'Keep' }));
  expect(dialog).not.toBeInTheDocument();
  expect(fetch).toHaveBeenCalledTimes(1);

  await user.click(clear);
  const confirmation = within(screen.getByRole('dialog'));
  await user.click(confirmation.getByRole('button', { name: 'Clear' }));
  expect(
    await confirmation.findByText('Unable to clear the announcement.'),
  ).toBeVisible();
  await user.click(confirmation.getByRole('button', { name: 'Clear' }));
  expect(
    confirmation.getByRole('button', { name: 'Clearing...' }),
  ).toBeDisabled();
  expect(confirmation.getByRole('button', { name: 'Keep' })).toBeDisabled();
  finishClear(answer(204));
  expect(
    await screen.findByRole('button', { name: /add announcement/i }),
  ).toBeVisible();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(fetch).toHaveBeenLastCalledWith(
    weekUrl,
    expect.objectContaining({ method: 'DELETE' }),
  );
});

test('reports a load failure and saves an empty draft as a deletion for the next week', async () => {
  const nextWeek = '2026-12-14';
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(answer(500, {}))
    .mockResolvedValueOnce(
      answer(200, { announcement: { message: 'Clean the fridge' } }),
    )
    .mockResolvedValueOnce(answer(204));
  const { rerender, user } = showAnnouncement(fetch);
  expect(
    await screen.findByText('Unable to load the weekly announcement.'),
  ).toBeVisible();
  rerender(<WeeklyAnnouncement householdId="house-1" weekStart={nextWeek} />);
  await user.click(
    await screen.findByRole('button', { name: 'Edit announcement' }),
  );
  await user.clear(
    screen.getByRole('textbox', { name: 'Weekly announcement' }),
  );
  await user.click(screen.getByRole('button', { name: 'Save' }));
  expect(
    await screen.findByRole('button', { name: /add announcement/i }),
  ).toBeVisible();
  expect(fetch).toHaveBeenLastCalledWith(
    expect.stringContaining(`${announcementUrl}?weekStart=${nextWeek}`),
    expect.objectContaining({ method: 'DELETE', body: undefined }),
  );
});
