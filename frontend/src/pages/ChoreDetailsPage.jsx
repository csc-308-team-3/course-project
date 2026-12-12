import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ChoreDetailsSwapAction from '../components/chores/ChoreDetailsSwapAction';
import Navbar from '../components/Navbar';
import PageDecorations from '../components/PageDecorations';
import { useAuth } from '../context/AuthContext';
import { useHousehold } from '../context/HouseholdContext';
import {
  getChoreInstanceDetails,
  setChoreInstanceCompletion,
} from '../services/chores';

function formatDate(dateValue) {
  if (!dateValue) {
    return 'Not set';
  }

  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${dateValue}T00:00:00`));
}

function formatTime(timeValue) {
  if (!timeValue) {
    return 'Not set';
  }

  const [hours, minutes] = timeValue.split(':').map(Number);
  const date = new Date(2000, 0, 1, hours, minutes);

  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function formatDuration(minutes) {
  return `${minutes} minute${minutes === 1 ? '' : 's'}`;
}

function formatStatus(status) {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function formatRecurrence(frequency) {
  return frequency === 'one-time'
    ? 'One-time chore'
    : `${frequency.charAt(0).toUpperCase() + frequency.slice(1)} recurring`;
}

function ChoreDetailsPage() {
  const { instanceId } = useParams();
  const { user } = useAuth();
  const { household } = useHousehold();
  const [chore, setChore] = useState(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [completionError, setCompletionError] = useState('');

  const householdId = household?.id;

  useEffect(() => {
    if (!householdId) {
      return;
    }

    async function loadChoreDetails() {
      setIsLoading(true);
      setError('');
      setCompletionError('');

      try {
        const data = await getChoreInstanceDetails(householdId, instanceId);
        setChore(data);
      } catch (loadError) {
        setChore(null);
        setError(loadError.message);
      } finally {
        setIsLoading(false);
      }
    }

    loadChoreDetails();
  }, [householdId, instanceId]);

  async function toggleCompletion() {
    setCompletionError('');
    setIsUpdating(true);

    try {
      const { status } = await setChoreInstanceCompletion(
        householdId,
        instanceId,
        chore.status !== 'complete',
      );
      setChore((current) =>
        current?.instanceId === instanceId ? { ...current, status } : current,
      );
    } catch (updateError) {
      setCompletionError(updateError.message);
    } finally {
      setIsUpdating(false);
    }
  }

  if (!householdId || isLoading) {
    return (
      <main className="app-page household-page">
        <PageDecorations />

        <section className="app-card chore-details-card">
          <Navbar />
          <p className="page-subtitle">Loading chore details…</p>
        </section>
      </main>
    );
  }

  if (!chore) {
    return (
      <main className="app-page household-page">
        <PageDecorations />

        <section className="app-card chore-details-card not-found-card">
          <Navbar />

          <div className="chore-details-content">
            <p className="eyebrow">CHORE DETAILS</p>
            <h1 className="page-title">
              {error === 'Chore not found.'
                ? 'Chore not found'
                : 'Unable to load chore details'}
            </h1>
            <p className="page-subtitle">
              {error || 'The requested chore could not be found.'}
            </p>

            <Link className="back-button" to="/household">
              Back to household
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="app-page household-page">
      <PageDecorations />

      <section className="app-card chore-details-card">
        <Navbar />

        <div className="chore-details-content">
          <Link className="back-button" to="/household">
            Back to household
          </Link>

          <p className="eyebrow">CHORE DETAILS</p>
          <h1 className="page-title">{chore.title}</h1>
          <p className="page-subtitle">Assigned to {chore.assigneeName}</p>

          <section className="chore-meta" aria-label="Chore information">
            <div className="detail-row">
              <span>Category</span>
              <strong>{chore.category}</strong>
            </div>

            <div className="detail-row">
              <span>Status</span>
              <strong>{formatStatus(chore.status)}</strong>
            </div>

            <div className="detail-row">
              <span>Due date</span>
              <strong>{formatDate(chore.dueDate)}</strong>
            </div>

            <div className="detail-row">
              <span>Due time</span>
              <strong>{formatTime(chore.dueTime)}</strong>
            </div>

            <div className="detail-row">
              <span>Estimated duration</span>
              <strong>{formatDuration(chore.estimatedDuration)}</strong>
            </div>

            <div className="detail-row">
              <span>Chore type</span>
              <strong>{formatRecurrence(chore.recurrenceFrequency)}</strong>
            </div>

            {chore.recurrenceStartDate && (
              <div className="detail-row">
                <span>Recurrence starts</span>
                <strong>{formatDate(chore.recurrenceStartDate)}</strong>
              </div>
            )}
          </section>

          <section className="instructions-card">
            <p className="eyebrow">INSTRUCTIONS</p>
            <p>{chore.instructions}</p>
          </section>

          {chore.choreId && (
            <Link
              className="back-button"
              to={`/household/chores/${chore.choreId}/history`}
            >
              View completion history
            </Link>
          )}

          {chore.instanceId === instanceId && user?.id === chore.assigneeId && (
            <div className="chore-details-actions">
              <button
                type="button"
                className="primary-button chore-completion-button"
                disabled={isUpdating}
                onClick={toggleCompletion}
              >
                {chore.status === 'complete'
                  ? 'Undo completion'
                  : 'Mark complete'}
              </button>
              {chore.status !== 'complete' && !isUpdating && (
                <ChoreDetailsSwapAction
                  key={`${householdId}:${instanceId}:${user.id}`}
                  householdId={householdId}
                  chore={chore}
                />
              )}
            </div>
          )}

          {completionError && (
            <p className="form-error" role="alert">
              {completionError}
            </p>
          )}
        </div>
      </section>
    </main>
  );
}

export default ChoreDetailsPage;
