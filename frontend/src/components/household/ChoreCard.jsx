import styles from './ChoreCard.module.css';

const statusStyles = {
  todo: styles.todoTask,
  due: styles.dueTask,
  complete: styles.completeTask,
};

export default function ChoreCard({
  chore,
  status,
  canSwap,
  outgoingRequest,
  onCancelRequest,
  onSwap,
}) {
  return (
    <div className={`${styles.taskCard} ${statusStyles[status]}`}>
      <div>
        <h3>{chore.title}</h3>
        <p>
          {status === 'complete' ? 'Completed' : 'Due'} {chore.dueDate}
        </p>
        {canSwap &&
          (outgoingRequest ? (
            <>
              <p className={styles.taskCardPending}>Request pending</p>
              <button
                type="button"
                className={styles.taskCardAction}
                onClick={() => onCancelRequest(outgoingRequest.id)}
              >
                Cancel request
              </button>
            </>
          ) : (
            <button
              type="button"
              className={styles.taskCardAction}
              onClick={() => onSwap(chore)}
            >
              Swap chore
            </button>
          ))}
      </div>
    </div>
  );
}
