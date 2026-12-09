import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { useHousehold } from '../context/HouseholdContext';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from '../services/notifications';
import { getProfile, updateProfile } from '../services/profile';

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function formatMonthAndYear(dateValue) {
  if (!dateValue) {
    return 'Not in a household yet';
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(dateValue));
}

function ProfilePage() {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const { hasHousehold, household, leaveHousehold } = useHousehold();

  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
  });
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [notificationPreferences, setNotificationPreferences] = useState(null);
  const [notificationError, setNotificationError] = useState('');
  const [notificationSaving, setNotificationSaving] = useState(false);
  const [showNotificationPreferences, setShowNotificationPreferences] =
    useState(false);

  const [isLeaveDialogOpen, setIsLeaveDialogOpen] = useState(false);
  const [isLeavingHousehold, setIsLeavingHousehold] = useState(false);
  const [leaveHouseholdError, setLeaveHouseholdError] = useState('');

  const isLastHouseholdMember =
    !household?.members || household.members.length <= 1;

  useEffect(() => {
    async function loadProfile() {
      try {
        const data = await getProfile();

        setProfile(data.profile);
        setForm({
          name: data.profile.name,
          email: data.profile.email,
        });
      } catch (loadError) {
        setError(loadError.message);
      } finally {
        setIsLoading(false);
      }
    }

    loadProfile();
  }, []);

  function handleFormChange(event) {
    const { name, value } = event.target;

    setForm((currentForm) => ({
      ...currentForm,
      [name]: value,
    }));
  }

  function startEditing() {
    setForm({
      name: profile.name,
      email: profile.email,
    });
    setError('');
    setIsEditing(true);
  }

  function cancelEditing() {
    setForm({
      name: profile.name,
      email: profile.email,
    });
    setError('');
    setIsEditing(false);
  }

  async function openNotificationPreferences() {
    setNotificationError('');
    setShowNotificationPreferences(true);

    try {
      const data = await getNotificationPreferences();
      setNotificationPreferences(data.preferences);
    } catch (loadError) {
      setNotificationError(loadError.message);
    }
  }

  function handleNotificationPreferenceChange(event) {
    const { checked, name, value, type } = event.target;
    setNotificationPreferences((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : Number(value),
    }));
  }

  async function saveNotificationPreferences(event) {
    event.preventDefault();
    setNotificationSaving(true);
    setNotificationError('');

    try {
      const data = await updateNotificationPreferences(notificationPreferences);
      setNotificationPreferences(data.preferences);
      setShowNotificationPreferences(false);
    } catch (saveError) {
      setNotificationError(saveError.message);
    } finally {
      setNotificationSaving(false);
    }
  }

  async function handleSave(event) {
    event.preventDefault();
    setError('');
    setIsSaving(true);

    try {
      const data = await updateProfile(form);

      setProfile(data.profile);
      setForm({
        name: data.profile.name,
        email: data.profile.email,
      });

      // Update the signed-in user stored in AuthContext too.
      setUser((currentUser) => ({
        ...currentUser,
        name: data.profile.name,
        email: data.profile.email,
      }));

      setIsEditing(false);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setIsSaving(false);
    }
  }

  function openLeaveHouseholdDialog() {
    setLeaveHouseholdError('');
    setIsLeaveDialogOpen(true);
  }

  function closeLeaveHouseholdDialog() {
    if (!isLeavingHousehold) {
      setIsLeaveDialogOpen(false);
    }
  }

  async function confirmLeaveHousehold() {
    setIsLeavingHousehold(true);
    setLeaveHouseholdError('');

    try {
      await leaveHousehold();
      navigate('/no-household');
    } catch (leaveError) {
      setLeaveHouseholdError(leaveError.message);
    } finally {
      setIsLeavingHousehold(false);
    }
  }

  if (isLoading) {
    return (
      <main className="app-page profile-page">
        <div className="bubble bubble-one" />
        <div className="bubble bubble-two" />
        <div className="sparkle sparkle-one">✦</div>
        <div className="sparkle sparkle-two">✦</div>

        <section className="app-card profile-card">
          <Navbar />
          <p className="page-subtitle">Loading profile…</p>
        </section>
      </main>
    );
  }

  if (!profile) {
    return (
      <main className="app-page profile-page">
        <p>{error || 'Unable to load your profile.'}</p>
      </main>
    );
  }

  return (
    <main className="app-page profile-page">
      <div className="bubble bubble-one" />
      <div className="bubble bubble-two" />
      <div className="sparkle sparkle-one">✦</div>
      <div className="sparkle sparkle-two">✦</div>

      <section className="app-card profile-card">
        <Navbar />

        <section className="profile-hero">
          <div className="profile-avatar">{getInitials(profile.name)}</div>

          <div>
            <p className="eyebrow">YOUR PROFILE</p>
            <h1 className="profile-name">{profile.name}</h1>
            <p className="page-subtitle">
              {profile.household
                ? `Member of ${profile.household.name}`
                : 'Not currently in a household'}
            </p>
          </div>

          <button
            type="button"
            className="secondary-button profile-edit-button"
            onClick={startEditing}
          >
            Edit profile
          </button>
        </section>

        {error && <p className="form-error">{error}</p>}

        {isEditing && (
          <section className="profile-section">
            <p className="eyebrow">EDIT PROFILE</p>
            <h2>Update account details</h2>

            <form className="profile-info-card" onSubmit={handleSave}>
              <label>
                Name
                <input
                  name="name"
                  type="text"
                  value={form.name}
                  onChange={handleFormChange}
                  minLength="1"
                  maxLength="100"
                  required
                />
              </label>

              <label>
                Email
                <input
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleFormChange}
                  required
                />
              </label>

              <div className="form-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={cancelEditing}
                  disabled={isSaving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="primary-button"
                  disabled={isSaving}
                >
                  {isSaving ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </form>
          </section>
        )}

        <div className="profile-layout">
          <div>
            <section className="profile-section">
              <p className="eyebrow">PROFILE INFORMATION</p>
              <h2>Account details</h2>

              <div className="profile-info-card">
                <div className="info-row">
                  <span>Email</span>
                  <strong>{profile.email}</strong>
                </div>

                <div className="info-row">
                  <span>Household member since</span>
                  <strong>
                    {formatMonthAndYear(profile.household?.joinedAt)}
                  </strong>
                </div>

                <div className="info-row">
                  <span>Chores completed</span>
                  <strong>{profile.completedChoreCount}</strong>
                </div>

                <div className="info-row">
                  <span>Household</span>
                  <strong>{profile.household?.name ?? 'None'}</strong>
                </div>
              </div>
            </section>

            <section className="profile-section">
              <p className="eyebrow">SETTINGS</p>
              <h2>Preferences</h2>

              <div className="settings-list">
                <button
                  type="button"
                  className="setting-row"
                  onClick={openNotificationPreferences}
                >
                  Notification preferences <span>›</span>
                </button>

                {showNotificationPreferences && (
                  <form
                    className="notification-preferences-form"
                    onSubmit={saveNotificationPreferences}
                  >
                    <h3>Notification preferences</h3>

                    {notificationError && (
                      <p className="form-error">{notificationError}</p>
                    )}

                    {!notificationPreferences ? (
                      <p>Loading preferences…</p>
                    ) : (
                      <>
                        <label className="notification-toggle">
                          <input
                            checked={notificationPreferences.assignmentEnabled}
                            name="assignmentEnabled"
                            onChange={handleNotificationPreferenceChange}
                            type="checkbox"
                          />
                          Notify me about new chore assignments
                        </label>

                        <label className="notification-toggle">
                          <input
                            checked={notificationPreferences.dueSoonEnabled}
                            name="dueSoonEnabled"
                            onChange={handleNotificationPreferenceChange}
                            type="checkbox"
                          />
                          Notify me when a chore is due soon
                        </label>

                        <label className="notification-minutes">
                          Remind me this many minutes before a chore is due
                          <input
                            disabled={!notificationPreferences.dueSoonEnabled}
                            max="10080"
                            min="1"
                            name="dueSoonMinutes"
                            onChange={handleNotificationPreferenceChange}
                            type="number"
                            value={notificationPreferences.dueSoonMinutes}
                          />
                        </label>

                        <div className="form-actions">
                          <button
                            className="secondary-button"
                            disabled={notificationSaving}
                            onClick={() =>
                              setShowNotificationPreferences(false)
                            }
                            type="button"
                          >
                            Cancel
                          </button>
                          <button
                            className="primary-button"
                            disabled={notificationSaving}
                            type="submit"
                          >
                            {notificationSaving
                              ? 'Saving…'
                              : 'Save preferences'}
                          </button>
                        </div>
                      </>
                    )}
                  </form>
                )}

                <button type="button" className="setting-row" disabled>
                  Change password <span>Coming soon</span>
                </button>

                <button type="button" className="setting-row" disabled>
                  Privacy settings <span>Coming soon</span>
                </button>

                {hasHousehold && (
                  <button
                    type="button"
                    className="setting-row leave-household-button"
                    onClick={openLeaveHouseholdDialog}
                  >
                    Leave household <span>›</span>
                  </button>
                )}
              </div>
            </section>
          </div>

          <aside className="awards-card">
            <p className="eyebrow">ACHIEVEMENTS</p>
            <h2>Chore awards</h2>

            <div className="award-item">
              <span>🌱</span>
              <div>
                <strong>The First of Many</strong>
                <p>Completed your first chore</p>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {isLeaveDialogOpen && (
        <div className="leave-household-dialog-backdrop">
          <section
            className="leave-household-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="leave-household-dialog-title"
          >
            <h2 id="leave-household-dialog-title">
              {isLastHouseholdMember ? 'Delete household?' : 'Leave household?'}
            </h2>

            <p>
              {isLastHouseholdMember
                ? `You are the only member of ${household?.name ?? 'this household'}. Leaving will permanently delete the household and its shared data. This cannot be undone.`
                : `You will lose access to ${household?.name ?? 'this household'}, but the household will remain available to its other members.`}
            </p>

            {leaveHouseholdError && (
              <p className="form-error">{leaveHouseholdError}</p>
            )}

            <div className="leave-household-dialog-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={closeLeaveHouseholdDialog}
                disabled={isLeavingHousehold}
              >
                Cancel
              </button>

              <button
                type="button"
                className={
                  isLastHouseholdMember
                    ? 'small-primary-button leave-household-confirm-delete-button'
                    : 'small-primary-button'
                }
                onClick={confirmLeaveHousehold}
                disabled={isLeavingHousehold}
              >
                {isLeavingHousehold
                  ? 'Leaving...'
                  : isLastHouseholdMember
                    ? 'Delete household'
                    : 'Leave household'}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

export default ProfilePage;
