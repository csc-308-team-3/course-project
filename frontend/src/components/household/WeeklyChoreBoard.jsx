import ChoreCard from './ChoreCard';
import styles from './WeeklyChoreBoard.module.css';

export default function WeeklyChoreBoard({
  board,
  loading,
  error,
  userId,
  outgoingRequests,
  onCancelRequest,
  onSwap,
}) {
  return (
    <div className={styles.choreBoard}>
      <div className={[styles.boardRow, styles.boardLabels].join(' ')}>
        <p>Roommates</p>
        <p className={styles.todoLabel}>To Do</p>
        <p className={styles.dueLabel}>Due Today</p>
        <p className={styles.completeLabel}>Complete</p>
      </div>

      {loading && (
        <div className={styles.boardRow}>
          <div className={styles.roommateName}>Loading chores...</div>
        </div>
      )}

      {error && (
        <div className={styles.boardRow}>
          <div className={styles.roommateName}>{error}</div>
        </div>
      )}

      {!loading && !error && board?.roommates.length === 0 && (
        <div className={styles.boardRow}>
          <div className={styles.roommateName}>No chores for this week.</div>
        </div>
      )}

      {board?.roommates.map((roommate) => (
        <div className={styles.boardRow} key={roommate.id}>
          <div className={styles.roommateName}>{roommate.name}</div>

          {['todo', 'due', 'complete'].map((status) => (
            <div key={status}>
              {roommate.chores[status].map((chore) => (
                <ChoreCard
                  key={chore.id}
                  chore={chore}
                  status={status}
                  canSwap={roommate.id === userId && status !== 'complete'}
                  outgoingRequest={outgoingRequests.find(
                    (request) => request.instanceId === chore.id,
                  )}
                  onCancelRequest={onCancelRequest}
                  onSwap={onSwap}
                />
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
