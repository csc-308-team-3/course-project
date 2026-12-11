import styles from './PointsSummary.module.css';

export default function PointsSummary({ score, pointsBehind }) {
  return (
    <div className={styles.pointsSummary}>
      <span className={styles.pointsIcon}>⭐</span>
      <div>
        <p>Your score</p>
        <strong>{score.toLocaleString('en-US')} points</strong>
      </div>
      <span className={styles.pointsMessage}>
        {pointsBehind === 0
          ? 'You are in first place!'
          : `${pointsBehind.toLocaleString('en-US')} points from first place`}
      </span>
    </div>
  );
}
