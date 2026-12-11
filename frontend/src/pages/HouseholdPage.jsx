import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { useHousehold } from '../context/HouseholdContext';
import {
  cancelChoreSwapRequest,
  getIncomingChoreSwapRequests,
  getOutgoingChoreSwapRequests,
  respondToChoreSwapRequest,
} from '../services/choreSwapRequests';

const apiBaseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function getCurrentWeekStart() {
  const today = new Date();
  const weekStart = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );

  const daysSinceMonday = (weekStart.getDay() + 6) % 7;
  weekStart.setDate(weekStart.getDate() - daysSinceMonday);

  return weekStart;
}

function formatWeekLabel(weekStart) {
  const weekEnd = addDays(weekStart, 6);

  const startLabel = weekStart.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
  });
  const endLabel = weekEnd.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
  });

  return `Week of ${startLabel} – ${endLabel}`;
}

function getWeekOptions(selectedWeek) {
  const currentWeekStart = getCurrentWeekStart();

  const options = [-2, -1, 0, 1, 2].map((weekOffset) => {
    const weekStart = addDays(currentWeekStart, weekOffset * 7);

    return {
      value: formatDate(weekStart),
      label: formatWeekLabel(weekStart),
    };
  });

  // A newly created chore can be due outside the default range, so keep its
  // week selectable after returning from the Add Chore page.
  if (!options.some((option) => option.value === selectedWeek)) {
    const [year, month, day] = selectedWeek.split('-').map(Number);
    options.push({
      value: selectedWeek,
      label: formatWeekLabel(new Date(year, month - 1, day)),
    });
    options.sort((a, b) => a.value.localeCompare(b.value));
  }

  return options;
}

function HouseholdPage() {
  const location = useLocation();
  const [selectedWeek, setSelectedWeek] = useState(
    () => location.state?.weekStart ?? formatDate(getCurrentWeekStart()),
  );
  const weekOptions = getWeekOptions(selectedWeek);
  const [board, setBoard] = useState(null);
  const [boardError, setBoardError] = useState('');
  const [boardLoading, setBoardLoading] = useState(true);
  const [boardVersion, setBoardVersion] = useState(0);
  const [incomingChoreSwapRequests, setIncomingChoreSwapRequests] = useState(
    [],
  );
  const [outgoingChoreSwapRequests, setOutgoingChoreSwapRequests] = useState(
    [],
  );
  const [choreSwapRequestError, setChoreSwapRequestError] = useState('');
  const [choreSwapRequestVersion, setChoreSwapRequestVersion] = useState(0);
  const { household } = useHousehold();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [copyMessage, setCopyMessage] = useState('');
  const [announcement, setAnnouncement] = useState(null);
  const [announcementDraft, setAnnouncementDraft] = useState('');
  const [announcementError, setAnnouncementError] = useState('');
  const [announcementLoading, setAnnouncementLoading] = useState(true);
  const [announcementSaving, setAnnouncementSaving] = useState(false);
  const [isEditingAnnouncement, setIsEditingAnnouncement] = useState(false);
  const [isClearAnnouncementDialogOpen, setIsClearAnnouncementDialogOpen] =
    useState(false);

  useEffect(() => {
    async function loadBoard() {
      setBoardLoading(true);
      setBoardError('');

      try {
        const response = await fetch(
          `${apiBaseUrl}/api/households/${household.id}/chore-board?weekStart=${selectedWeek}`,
          { credentials: 'include' },
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Unable to load the chore board.');
        }

        setBoard(data);
      } catch (error) {
        setBoard(null);
        setBoardError(error.message);
      } finally {
        setBoardLoading(false);
      }
    }

    loadBoard();
  }, [household.id, selectedWeek, boardVersion]);

  useEffect(() => {
    async function loadChoreSwapRequests() {
      try {
        const [incoming, outgoing] = await Promise.all([
          getIncomingChoreSwapRequests(household.id),
          getOutgoingChoreSwapRequests(household.id),
        ]);
        setIncomingChoreSwapRequests(incoming.choreSwapRequests);
        setOutgoingChoreSwapRequests(outgoing.choreSwapRequests);
      } catch (error) {
        setChoreSwapRequestError(error.message);
      }
    }

    loadChoreSwapRequests();
  }, [household.id, choreSwapRequestVersion]);

  useEffect(() => {
    async function loadAnnouncement() {
      setAnnouncementLoading(true);
      setAnnouncementError('');

      try {
        const response = await fetch(
          `${apiBaseUrl}/api/households/${household.id}/announcements?weekStart=${selectedWeek}`,
          { credentials: 'include' },
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || 'Unable to load the weekly announcement.',
          );
        }

        setAnnouncement(data.announcement);
        setAnnouncementDraft(data.announcement?.message ?? '');
        setIsEditingAnnouncement(false);
      } catch (error) {
        setAnnouncement(null);
        setAnnouncementError(error.message);
      } finally {
        setAnnouncementLoading(false);
      }
    }

    loadAnnouncement();
  }, [household.id, selectedWeek]);

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(household.inviteCode);
      setCopyMessage('Copied!');
    } catch {
      setCopyMessage('Copy failed');
    }

    window.setTimeout(() => setCopyMessage(''), 2000);
  }

  function startEditingAnnouncement() {
    setAnnouncementDraft(announcement?.message ?? '');
    setAnnouncementError('');
    setIsEditingAnnouncement(true);
  }

  function cancelEditingAnnouncement() {
    setAnnouncementDraft(announcement?.message ?? '');
    setAnnouncementError('');
    setIsEditingAnnouncement(false);
  }

  function openClearAnnouncementDialog() {
    setAnnouncementError('');
    setIsClearAnnouncementDialogOpen(true);
  }

  function closeClearAnnouncementDialog() {
    setIsClearAnnouncementDialogOpen(false);
  }

  async function clearAnnouncement() {
    setAnnouncementSaving(true);
    setAnnouncementError('');

    try {
      const response = await fetch(
        `/api/households/${household.id}/announcements?weekStart=${selectedWeek}`,
        {
          method: 'DELETE',
          credentials: 'include',
        },
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Unable to clear the announcement.');
      }

      setAnnouncement(null);
      setAnnouncementDraft('');
      setIsEditingAnnouncement(false);
      setIsClearAnnouncementDialogOpen(false);
    } catch (error) {
      setAnnouncementError(error.message);
    } finally {
      setAnnouncementSaving(false);
    }
  }

  async function saveAnnouncement(event) {
    event.preventDefault();

    const message = announcementDraft.trim();
    const isDeletingAnnouncement = !message;

    setAnnouncementSaving(true);
    setAnnouncementError('');

    try {
      const response = await fetch(
        isDeletingAnnouncement
          ? `${apiBaseUrl}/api/households/${household.id}/announcements?weekStart=${selectedWeek}`
          : `${apiBaseUrl}/api/households/${household.id}/announcements`,
        {
          method: isDeletingAnnouncement ? 'DELETE' : 'PUT',
          credentials: 'include',
          headers: isDeletingAnnouncement
            ? undefined
            : { 'Content-Type': 'application/json' },
          body: isDeletingAnnouncement
            ? undefined
            : JSON.stringify({
                weekStart: selectedWeek,
                message,
              }),
        },
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Unable to save the announcement.');
      }

      if (isDeletingAnnouncement) {
        setAnnouncement(null);
        setAnnouncementDraft('');
      } else {
        const data = await response.json();
        setAnnouncement(data.announcement);
        setAnnouncementDraft(data.announcement.message);
      }

      setIsEditingAnnouncement(false);
    } catch (error) {
      setAnnouncementError(error.message);
    } finally {
      setAnnouncementSaving(false);
    }
  }

  function statusClass(status) {
    if (status === 'todo') return 'todo-task';
    if (status === 'due') return 'due-task';
    return 'complete-task';
  }

  function statusMessage(chore, status) {
    return status === 'complete'
      ? `Completed ${chore.dueDate}`
      : `Due ${chore.dueDate}`;
  }

  async function respondToRequest(requestId, action) {
    setChoreSwapRequestError('');

    try {
      await respondToChoreSwapRequest(household.id, requestId, action);
    } catch (error) {
      setChoreSwapRequestError(error.message);
    } finally {
      setChoreSwapRequestVersion((version) => version + 1);
      setBoardVersion((version) => version + 1);
    }
  }

  async function cancelRequest(requestId) {
    setChoreSwapRequestError('');

    try {
      await cancelChoreSwapRequest(household.id, requestId);
    } catch (error) {
      setChoreSwapRequestError(error.message);
    } finally {
      setChoreSwapRequestVersion((version) => version + 1);
    }
  }

  function outgoingRequestFor(choreId) {
    return outgoingChoreSwapRequests.find(
      (choreSwapRequest) => choreSwapRequest.instanceId === choreId,
    );
  }

  return (
    <main className="app-page household-page">
      <div className="bubble bubble-one" />
      <div className="bubble bubble-two" />
      <div className="sparkle sparkle-one">✦</div>
      <div className="sparkle sparkle-two">✦</div>

      <section className="app-card household-card">
        <Navbar />

        {location.state?.choreCreated && (
          <p className="chore-success" role="status">
            Chore created successfully.
          </p>
        )}

        <section className="board-intro">
          <p className="eyebrow">HOUSEHOLD CHORE BOARD</p>
          <h1 className="board-title">{household.name}</h1>

          <div className="board-details">
            <div className="week-picker">
              <select
                className="week-selector"
                value={selectedWeek}
                onChange={(event) => setSelectedWeek(event.target.value)}
                aria-label="Choose a week"
              >
                {weekOptions.map((week) => (
                  <option key={week.value} value={week.value}>
                    {week.label}
                  </option>
                ))}
              </select>

              <span className="dropdown-arrow" aria-hidden="true">
                ▼
              </span>
            </div>

            <p className="group-code">
              Group code: <strong>{household.inviteCode}</strong>
              <button
                type="button"
                className="copy-code-button"
                onClick={handleCopyCode}
                title={copyMessage || 'Copy group code'}
                aria-label={copyMessage || 'Copy group code'}
              >
                {copyMessage === 'Copied!' ? '✓' : '⧉'}
              </button>
            </p>
          </div>
        </section>

        <section className="board-section">
          <div className="section-heading">
            <div className="announcement-content">
              <div className="announcement-heading">
                <p className="eyebrow">THIS WEEK&apos;S ANNOUNCEMENT:</p>

                {!announcementLoading &&
                  !isEditingAnnouncement &&
                  announcement && (
                    <button
                      type="button"
                      className="text-button announcement-edit-button"
                      onClick={startEditingAnnouncement}
                    >
                      {announcement ? 'Edit announcement' : 'Add announcement'}
                    </button>
                  )}
              </div>

              {announcementLoading && (
                <p className="announcement-message">Loading announcement...</p>
              )}

              {!announcementLoading && !isEditingAnnouncement && (
                <>
                  {announcement ? (
                    <h2 className="announcement-message">
                      {announcement.message}
                    </h2>
                  ) : (
                    <div className="announcement-empty-space">
                      <button
                        type="button"
                        className="small-primary-button announcement-add-button"
                        onClick={startEditingAnnouncement}
                      >
                        + Add announcement
                      </button>
                    </div>
                  )}
                </>
              )}

              {!announcementLoading && isEditingAnnouncement && (
                <form className="announcement-form" onSubmit={saveAnnouncement}>
                  <input
                    className="announcement-input"
                    type="text"
                    value={announcementDraft}
                    onChange={(event) =>
                      setAnnouncementDraft(event.target.value)
                    }
                    placeholder="Write this week's announcement..."
                    maxLength="75"
                    aria-label="Weekly announcement"
                    style={{ marginBottom: 0 }}
                  />

                  <div
                    className="announcement-form-actions"
                    style={{ display: 'flex', gap: '20px', marginTop: '10px' }}
                  >
                    <button
                      type="submit"
                      className="text-button"
                      disabled={announcementSaving}
                    >
                      {announcementSaving ? 'Saving...' : 'Save'}
                    </button>

                    <button
                      type="button"
                      className="text-button"
                      onClick={cancelEditingAnnouncement}
                      disabled={announcementSaving}
                    >
                      Cancel
                    </button>

                    {announcement && (
                      <button
                        type="button"
                        className="text-button announcement-clear-button"
                        onClick={openClearAnnouncementDialog}
                        disabled={announcementSaving}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </form>
              )}

              {announcementError && (
                <p className="announcement-error">{announcementError}</p>
              )}
            </div>

            <Link
              to="/household/chores/new"
              className="small-primary-button"
              style={{ textDecoration: 'none' }}
            >
              + Add chore
            </Link>
          </div>

          {choreSwapRequestError && (
            <p className="form-error">{choreSwapRequestError}</p>
          )}

          {incomingChoreSwapRequests.length > 0 && (
            <section className="incoming-chore-swap-requests">
              <p className="eyebrow">CHORE SWAP REQUESTS</p>

              {incomingChoreSwapRequests.map((choreSwapRequest) => (
                <article
                  className="incoming-chore-swap-request"
                  key={choreSwapRequest.id}
                >
                  <div>
                    <p>
                      <strong>{choreSwapRequest.requesterName}</strong> wants to
                      swap a chore with you
                    </p>
                    <h3>{choreSwapRequest.choreTitle}</h3>
                    <p>Due {choreSwapRequest.dueDate}</p>
                  </div>

                  <div className="chore-swap-response-actions">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() =>
                        respondToRequest(choreSwapRequest.id, 'decline')
                      }
                    >
                      Deny
                    </button>
                    <button
                      type="button"
                      className="small-primary-button"
                      onClick={() =>
                        respondToRequest(choreSwapRequest.id, 'accept')
                      }
                    >
                      Accept
                    </button>
                  </div>
                </article>
              ))}
            </section>
          )}

          <div className="chore-board">
            <div className="board-row board-labels">
              <p>Roommates</p>
              <p className="todo-label">To Do</p>
              <p className="due-label">Due Today</p>
              <p className="complete-label">Complete</p>
            </div>

            {boardLoading && (
              <div className="board-row">
                <div className="roommate-name">Loading chores...</div>
              </div>
            )}

            {boardError && (
              <div className="board-row">
                <div className="roommate-name">{boardError}</div>
              </div>
            )}

            {!boardLoading && !boardError && board.roommates.length === 0 && (
              <div className="board-row">
                <div className="roommate-name">No chores for this week.</div>
              </div>
            )}

            {board?.roommates.map((roommate) => (
              <div className="board-row" key={roommate.id}>
                <div className="roommate-name">{roommate.name}</div>

                {['todo', 'due', 'complete'].map((status) => (
                  <div key={status}>
                    {roommate.chores[status].map((chore) => (
                      <div
                        className={`task-card ${statusClass(status)}`}
                        key={chore.id}
                      >
                        <div>
                          <Link
                            className="task-card-link"
                            to={`/chores/${chore.id}`}
                          >
                            <h3>{chore.title}</h3>
                            <p>{statusMessage(chore, status)}</p>
                          </Link>

                          {roommate.id === user?.id &&
                            status !== 'complete' &&
                            (outgoingRequestFor(chore.id) ? (
                              <>
                                <p className="task-card-pending">
                                  Request pending
                                </p>
                                <button
                                  type="button"
                                  className="task-card-action"
                                  onClick={() =>
                                    cancelRequest(
                                      outgoingRequestFor(chore.id).id,
                                    )
                                  }
                                >
                                  Cancel request
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                className="task-card-action"
                                onClick={() =>
                                  navigate(
                                    `/household/chore-swap-requests/${chore.id}`,
                                    { state: { chore } },
                                  )
                                }
                              >
                                Swap chore
                              </button>
                            ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>
      </section>

      {isClearAnnouncementDialogOpen && (
        <div className="announcement-dialog-backdrop">
          <section
            className="announcement-clear-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="clear-announcement-title"
          >
            <h2 id="clear-announcement-title">Clear announcement?</h2>

            <p>
              Are you sure you want to remove this week&apos;s announcement?
            </p>

            {announcementError && (
              <p className="announcement-error">{announcementError}</p>
            )}

            <div className="announcement-dialog-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={closeClearAnnouncementDialog}
                disabled={announcementSaving}
              >
                Keep
              </button>

              <button
                type="button"
                className="small-primary-button announcement-confirm-clear-button"
                onClick={clearAnnouncement}
                disabled={announcementSaving}
              >
                {announcementSaving ? 'Clearing...' : 'Clear'}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

export default HouseholdPage;
