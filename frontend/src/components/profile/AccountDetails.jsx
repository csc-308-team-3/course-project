import styles from './AccountDetails.module.css';

function formatMonthAndYear(dateValue) {
  if (!dateValue) {
    return 'Not in a household yet';
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(dateValue));
}

export default function AccountDetails({ profile }) {
  return (
    <section className="profile-section">
      <p className="eyebrow">PROFILE INFORMATION</p>
      <h2>Account details</h2>

      <div className="profile-info-card">
        <div className={styles.infoRow}>
          <span>Email</span>
          <strong>{profile.email}</strong>
        </div>

        <div className={styles.infoRow}>
          <span>Household member since</span>
          <strong>{formatMonthAndYear(profile.household?.joinedAt)}</strong>
        </div>

        <div className={styles.infoRow}>
          <span>Chores completed</span>
          <strong>{profile.completedChoreCount}</strong>
        </div>

        <div className={styles.infoRow}>
          <span>Household</span>
          <strong>{profile.household?.name ?? 'None'}</strong>
        </div>
      </div>
    </section>
  );
}
