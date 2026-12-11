import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getOutgoingChoreSwapRequests } from '../../services/choreSwapRequests';
import styles from './ChoreDetailsSwapAction.module.css';

export default function ChoreDetailsSwapAction({ householdId, chore }) {
  const { instanceId, title, dueDate } = chore;
  const [availability, setAvailability] = useState('checking');

  useEffect(() => {
    let active = true;

    async function checkAvailability() {
      try {
        const { choreSwapRequests } =
          await getOutgoingChoreSwapRequests(householdId);

        if (active) {
          const pending = choreSwapRequests.some(
            (request) => request.instanceId === instanceId,
          );
          setAvailability(pending ? 'pending' : 'available');
        }
      } catch {
        if (active) setAvailability('unavailable');
      }
    }

    checkAvailability();
    return () => {
      active = false;
    };
  }, [householdId, instanceId]);

  if (availability === 'checking') return null;

  if (availability !== 'available') {
    return (
      <span className={styles.status} role="status">
        {availability === 'pending'
          ? 'Swap request pending'
          : 'Unable to check swap requests.'}
      </span>
    );
  }

  return (
    <Link
      className={`small-primary-button ${styles.link}`}
      to={`/household/chore-swap-requests/${instanceId}`}
      state={{ chore: { title, dueDate } }}
    >
      Request swap
    </Link>
  );
}
