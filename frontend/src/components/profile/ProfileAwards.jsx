import styles from './ProfileAwards.module.css';

export default function ProfileAwards({ awards = [] }) {
  return (
    <aside className={styles.card} aria-labelledby="profile-awards-heading">
      <h2 id="profile-awards-heading">Chore awards</h2>
      {awards.length > 0 ? (
        <ul className={styles.list}>
          {awards.map(({ id, name, description, unlocked, progress }) => (
            <li className={unlocked ? styles.earnedItem : styles.item} key={id}>
              <div className={styles.heading}>
                <h3>{name}</h3>
                <span className={styles.status}>
                  {unlocked ? 'Earned' : 'Locked'}
                </span>
              </div>
              <p>{description}</p>
              {progress && !unlocked && (
                <p className={styles.progress}>
                  {progress.current} of {progress.target} chores
                </p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>Awards are currently unavailable.</p>
      )}
    </aside>
  );
}
