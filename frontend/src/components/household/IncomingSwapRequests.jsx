import styles from './IncomingSwapRequests.module.css';

export default function IncomingSwapRequests({ requests, onRespond }) {
  if (requests.length === 0) return null;

  return (
    <section className={styles.requests}>
      <p className="eyebrow">CHORE SWAP REQUESTS</p>

      {requests.map((choreSwapRequest) => (
        <article
          className={styles.incomingChoreSwapRequest}
          key={choreSwapRequest.id}
        >
          <div>
            <p>
              <strong>{choreSwapRequest.requesterName}</strong> wants to swap a
              chore with you
            </p>
            <h3>{choreSwapRequest.choreTitle}</h3>
            <p>Due {choreSwapRequest.dueDate}</p>
          </div>

          <div className={styles.choreSwapResponseActions}>
            <button
              type="button"
              className="secondary-button"
              onClick={() => onRespond(choreSwapRequest.id, 'decline')}
            >
              Deny
            </button>
            <button
              type="button"
              className="small-primary-button"
              onClick={() => onRespond(choreSwapRequest.id, 'accept')}
            >
              Accept
            </button>
          </div>
        </article>
      ))}
    </section>
  );
}
