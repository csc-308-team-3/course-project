import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from './WeeklyAnnouncement.module.css';

const apiBaseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export default function WeeklyAnnouncement({ householdId, weekStart }) {
  const [announcement, setAnnouncement] = useState(null);
  const [announcementDraft, setAnnouncementDraft] = useState('');
  const [announcementError, setAnnouncementError] = useState('');
  const [announcementLoading, setAnnouncementLoading] = useState(true);
  const [announcementSaving, setAnnouncementSaving] = useState(false);
  const [isEditingAnnouncement, setIsEditingAnnouncement] = useState(false);
  const [isClearAnnouncementDialogOpen, setIsClearAnnouncementDialogOpen] =
    useState(false);

  useEffect(() => {
    async function loadAnnouncement() {
      setAnnouncementLoading(true);
      setAnnouncementError('');

      try {
        const response = await fetch(
          `${apiBaseUrl}/api/households/${householdId}/announcements?weekStart=${weekStart}`,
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
  }, [householdId, weekStart]);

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
        `/api/households/${householdId}/announcements?weekStart=${weekStart}`,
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
          ? `${apiBaseUrl}/api/households/${householdId}/announcements?weekStart=${weekStart}`
          : `${apiBaseUrl}/api/households/${householdId}/announcements`,
        {
          method: isDeletingAnnouncement ? 'DELETE' : 'PUT',
          credentials: 'include',
          headers: isDeletingAnnouncement
            ? undefined
            : { 'Content-Type': 'application/json' },
          body: isDeletingAnnouncement
            ? undefined
            : JSON.stringify({
                weekStart,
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

  return (
    <>
      <div className="announcement-content">
        <div className={styles.announcementHeading}>
          <p className="eyebrow">THIS WEEK&apos;S ANNOUNCEMENT:</p>

          {!announcementLoading && !isEditingAnnouncement && announcement && (
            <button
              type="button"
              className={['text-button', styles.announcementEditButton].join(
                ' ',
              )}
              onClick={startEditingAnnouncement}
            >
              Edit announcement
            </button>
          )}
        </div>

        {announcementLoading && (
          <p className={styles.announcementMessage}>Loading announcement...</p>
        )}

        {!announcementLoading && !isEditingAnnouncement && (
          <>
            {announcement ? (
              <h2 className={styles.announcementMessage}>
                {announcement.message}
              </h2>
            ) : (
              <div className={styles.announcementEmptySpace}>
                <button
                  type="button"
                  className={[
                    'small-primary-button',
                    styles.announcementAddButton,
                  ].join(' ')}
                  onClick={startEditingAnnouncement}
                >
                  + Add announcement
                </button>
              </div>
            )}
          </>
        )}

        {!announcementLoading && isEditingAnnouncement && (
          <form className={styles.announcementForm} onSubmit={saveAnnouncement}>
            <input
              className={styles.announcementInput}
              type="text"
              value={announcementDraft}
              onChange={(event) => setAnnouncementDraft(event.target.value)}
              placeholder="Write this week's announcement..."
              maxLength="75"
              aria-label="Weekly announcement"
            />

            <div className={styles.announcementFormActions}>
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
                  className={[
                    'text-button',
                    styles.announcementClearButton,
                  ].join(' ')}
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
          <p className={styles.announcementError}>{announcementError}</p>
        )}
      </div>
      {isClearAnnouncementDialogOpen &&
        createPortal(
          <div className={styles.announcementDialogBackdrop}>
            <section
              className={styles.announcementClearDialog}
              role="dialog"
              aria-modal="true"
              aria-labelledby="clear-announcement-title"
            >
              <h2 id="clear-announcement-title">Clear announcement?</h2>

              <p>
                Are you sure you want to remove this week&apos;s announcement?
              </p>

              {announcementError && (
                <p className={styles.announcementError}>{announcementError}</p>
              )}

              <div className={styles.announcementDialogActions}>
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
                  className={[
                    'small-primary-button',
                    styles.announcementConfirmClearButton,
                  ].join(' ')}
                  onClick={clearAnnouncement}
                  disabled={announcementSaving}
                >
                  {announcementSaving ? 'Clearing...' : 'Clear'}
                </button>
              </div>
            </section>
          </div>,
          document.body,
        )}
    </>
  );
}
