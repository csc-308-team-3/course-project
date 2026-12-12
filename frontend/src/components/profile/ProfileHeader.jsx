import ProfileImage from './ProfileImage';
import styles from './ProfileHeader.module.css';

export default function ProfileHeader({ profile, onEdit }) {
  return (
    <section className={styles.profileHero}>
      <ProfileImage name={profile.name} />

      <div>
        <p className="eyebrow">YOUR PROFILE</p>
        <h1 className={styles.profileName}>{profile.name}</h1>
        <p className="page-subtitle">
          {profile.household
            ? `Member of ${profile.household.name}`
            : 'Not currently in a household'}
        </p>
      </div>

      <button
        type="button"
        className={`secondary-button ${styles.profileEditButton}`}
        onClick={onEdit}
      >
        Edit profile
      </button>
    </section>
  );
}
