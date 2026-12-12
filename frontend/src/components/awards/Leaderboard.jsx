import InitialsAvatar from '../InitialsAvatar';
import styles from './Leaderboard.module.css';

function medal(rank) {
  return { 1: '🥇', 2: '🥈', 3: '🥉' }[rank] ?? '';
}

export default function Leaderboard({ householdName, members }) {
  return (
    <section className={styles.leaderboardCard}>
      <div className={styles.leaderboardHeading}>
        <div>
          <p className="eyebrow">{householdName}</p>
          <h2>House leaderboard</h2>
        </div>
        <span>All time</span>
      </div>
      <div className={styles.leaderboardLabels}>
        <span>Rank</span>
        <span>Roommate</span>
        <span>Points</span>
      </div>

      {members.map((roommate) => (
        <article className={styles.leaderboardRow} key={roommate.id}>
          <span className={styles.leaderboardRank}>
            {medal(roommate.rank)} {roommate.rank}
          </span>
          <div className={styles.leaderboardPerson}>
            <InitialsAvatar
              name={roommate.name}
              className={styles.leaderboardAvatar}
            />
            <strong>{roommate.name}</strong>
          </div>
          <strong className={styles.leaderboardPoints}>
            {roommate.points.toLocaleString('en-US')}
          </strong>
        </article>
      ))}
    </section>
  );
}
