import { Link } from 'react-router-dom';
import styles from './CalendarDay.module.css';

export default function CalendarDay({ day, chores }) {
  if (!day) {
    return <div className={`${styles.day} ${styles.empty}`} />;
  }

  return (
    <article
      className={day.isToday ? `${styles.day} ${styles.today}` : styles.day}
    >
      <strong>{day.dayNumber}</strong>
      <div className={styles.choreList}>
        {chores.map((chore) => (
          <Link
            className={styles.chore}
            key={chore.id}
            to={`/chores/${chore.id}`}
          >
            {chore.title}
          </Link>
        ))}
      </div>
    </article>
  );
}
