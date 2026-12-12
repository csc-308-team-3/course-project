import { useState } from 'react';
import styles from './SwapRequestForm.module.css';

export default function SwapRequestForm({
  roommates,
  loading,
  loadError,
  onSubmit,
  onCancel,
}) {
  const [recipientId, setRecipientId] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!recipientId || loading || submitting) {
      return;
    }

    setSubmitting(true);
    setSubmitError('');

    try {
      await onSubmit(recipientId);
    } catch (requestError) {
      setSubmitError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <fieldset className={styles.picker} disabled={loading || submitting}>
        <legend>Choose a roommate</legend>

        {loading && <p>Loading roommates...</p>}

        {!loading && roommates.length === 0 && (
          <p>No other roommates are available.</p>
        )}

        {!loading &&
          roommates.map((roommate) => (
            <label className={styles.option} key={roommate.id}>
              <input
                type="radio"
                name="recipient"
                value={roommate.id}
                checked={recipientId === roommate.id}
                onChange={(event) => setRecipientId(event.target.value)}
              />
              {roommate.name}
            </label>
          ))}
      </fieldset>

      {(submitError || loadError) && (
        <p className="form-error">{submitError || loadError}</p>
      )}

      <div className={styles.actions}>
        <button type="button" className="secondary-button" onClick={onCancel}>
          Back
        </button>
        <button
          type="submit"
          className="primary-button"
          disabled={!recipientId || submitting}
        >
          {submitting ? 'Sending...' : 'Confirm request'}
        </button>
      </div>
    </form>
  );
}
