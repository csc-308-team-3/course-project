import { useEffect, useState } from 'react';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { useHousehold } from '../context/HouseholdContext';
import {
  applySkipTicket,
  getSkipTicketDashboard,
  submitDispute,
} from '../services/skipTickets';

function SkipTicketsPage() {
  const { user } = useAuth();
  const { household } = useHousehold();
  const householdId = household?.id ?? user?.householdId;
  const [dashboard, setDashboard] = useState(null);
  const [selectedChoreId, setSelectedChoreId] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!householdId) {
      return;
    }

    async function loadDashboard() {
      setError('');

      try {
        const data = await getSkipTicketDashboard(householdId);
        setDashboard(data);
      } catch (loadError) {
        setDashboard(null);
        setError(loadError.message);
      }
    }

    loadDashboard();
  }, [householdId]);

  async function handleSkip(event) {
    event.preventDefault();
    setError('');
    setNotice('');

    if (!selectedChoreId) {
      setError('Choose a chore before using a skip ticket.');
      return;
    }

    setIsSubmitting(true);

    try {
      const data = await applySkipTicket(householdId, selectedChoreId);
      setDashboard(data);
      setSelectedChoreId('');
      setNotice('Your skip ticket was applied to the selected chore.');
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDispute(event) {
    event.preventDefault();
    setError('');
    setNotice('');

    if (!selectedChoreId) {
      setError('Choose a chore before submitting a dispute.');
      return;
    }

    if (reason.trim().length < 10) {
      setError('Add at least 10 characters explaining the dispute.');
      return;
    }

    setIsSubmitting(true);

    try {
      const data = await submitDispute(householdId, {
        choreId: selectedChoreId,
        reason,
      });
      setDashboard(data);
      setReason('');
      setNotice('Your dispute was submitted for review.');
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  const hasEligibleChores = dashboard?.eligibleChores.length > 0;

  return (
    <main className="app-page tickets-page">
      <div className="bubble bubble-one" />
      <div className="bubble bubble-two" />
      <div className="sparkle sparkle-one">✦</div>
      <div className="sparkle sparkle-two">✦</div>

      <section className="app-card tickets-page-card">
        <Navbar />

        <section className="tickets-content">
          <div className="tickets-intro">
            <p className="eyebrow">SKIP TICKETS & DISPUTES</p>
            <h1 className="page-title">Need a little flexibility?</h1>
            <p className="page-subtitle">
              Use a limited skip ticket for one open chore, or ask your
              household to review an assignment.
            </p>
          </div>

          {!householdId && (
            <p className="form-error" role="alert">
              Join a household before managing skip tickets.
            </p>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {notice && <p className="tickets-notice">{notice}</p>}

          {!dashboard && householdId && <p>Loading your ticket balance…</p>}

          {dashboard && (
            <div className="tickets-grid">
              <section
                className="ticket-balance-card"
                aria-label="Skip ticket balance"
              >
                <p className="eyebrow">YOUR BALANCE</p>
                <strong>
                  {dashboard.ticketBalance}
                  <span> / {dashboard.ticketLimit}</span>
                </strong>
                <p>skip tickets available</p>
                <small>Tickets reset {dashboard.resetsOn}.</small>
              </section>

              <section className="tickets-rules-card">
                <p className="eyebrow">HOW IT WORKS</p>
                <ul>
                  <li>
                    Use one ticket only for an open chore assigned to you.
                  </li>
                  <li>
                    Tickets are limited each cycle and cannot be transferred.
                  </li>
                  <li>Disputes are visible to your household for review.</li>
                </ul>
              </section>

              <section className="tickets-action-card">
                <h2>Use a skip ticket</h2>
                {!hasEligibleChores ? (
                  <p className="tickets-empty">
                    No eligible chores are available to skip.
                  </p>
                ) : (
                  <form onSubmit={handleSkip}>
                    <label htmlFor="skip-chore">Assigned chore</label>
                    <select
                      id="skip-chore"
                      value={selectedChoreId}
                      onChange={(event) =>
                        setSelectedChoreId(event.target.value)
                      }
                    >
                      <option value="">Choose a chore</option>
                      {dashboard.eligibleChores.map((chore) => (
                        <option key={chore.id} value={chore.id}>
                          {chore.title} — {chore.dueLabel}
                        </option>
                      ))}
                    </select>
                    <button
                      className="primary-button"
                      disabled={isSubmitting || dashboard.ticketBalance === 0}
                      type="submit"
                    >
                      Use skip ticket
                    </button>
                  </form>
                )}
                {dashboard.ticketBalance === 0 && (
                  <p className="tickets-empty">
                    You have no skip tickets left this cycle.
                  </p>
                )}
              </section>

              <section className="tickets-action-card">
                <h2>Dispute an assignment</h2>
                {!hasEligibleChores ? (
                  <p className="tickets-empty">
                    No open chores are available to dispute.
                  </p>
                ) : (
                  <form onSubmit={handleDispute}>
                    <label htmlFor="dispute-chore">Assigned chore</label>
                    <select
                      id="dispute-chore"
                      value={selectedChoreId}
                      onChange={(event) =>
                        setSelectedChoreId(event.target.value)
                      }
                    >
                      <option value="">Choose a chore</option>
                      {dashboard.eligibleChores.map((chore) => (
                        <option key={chore.id} value={chore.id}>
                          {chore.title} — {chore.dueLabel}
                        </option>
                      ))}
                    </select>
                    <label htmlFor="dispute-reason">
                      Why should this be reviewed?
                    </label>
                    <textarea
                      id="dispute-reason"
                      maxLength="500"
                      onChange={(event) => setReason(event.target.value)}
                      placeholder="Explain what needs review."
                      rows="4"
                      value={reason}
                    />
                    <button
                      className="secondary-button"
                      disabled={isSubmitting}
                      type="submit"
                    >
                      Submit dispute
                    </button>
                  </form>
                )}
              </section>

              <section className="disputes-card">
                <div>
                  <p className="eyebrow">YOUR DISPUTES</p>
                  <h2>Review status</h2>
                </div>
                {dashboard.disputes.length === 0 ? (
                  <p className="tickets-empty">
                    You have not submitted any disputes.
                  </p>
                ) : (
                  <ul className="dispute-list">
                    {dashboard.disputes.map((dispute) => (
                      <li key={dispute.id}>
                        <div>
                          <strong>{dispute.choreTitle}</strong>
                          <p>{dispute.reason}</p>
                        </div>
                        <span>{dispute.status}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
        </section>
      </section>
    </main>
  );
}

export default SkipTicketsPage;
