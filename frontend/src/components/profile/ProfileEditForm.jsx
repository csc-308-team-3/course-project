import styles from './ProfileEditForm.module.css';

export default function ProfileEditForm({
  form,
  saving,
  onChange,
  onCancel,
  onSubmit,
}) {
  return (
    <section className="profile-section">
      <p className="eyebrow">EDIT PROFILE</p>
      <h2>Update account details</h2>

      <form
        className={`profile-info-card ${styles.fields}`}
        onSubmit={onSubmit}
      >
        <label>
          Name
          <input
            name="name"
            type="text"
            value={form.name}
            onChange={onChange}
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
            onChange={onChange}
            required
          />
        </label>

        <div className="form-actions">
          <button
            type="button"
            className="secondary-button"
            onClick={onCancel}
            disabled={saving}
          >
            Cancel
          </button>

          <button type="submit" className="primary-button" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>
    </section>
  );
}
