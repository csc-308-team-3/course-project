import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { useHousehold } from '../context/HouseholdContext';
import { createChore, getWeekStart } from '../services/chores';

const scheduleLabels = {
  dueTime: 'due time',
  dueDate: 'due date',
  recurrenceStartDate: 'recurrence start date',
};
const scheduleError = (name) => `Enter a valid ${scheduleLabels[name]}.`;

function openNativePicker({ currentTarget }) {
  try {
    currentTarget.showPicker?.();
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
  }
}

function validateForm(form, members) {
  const errors = [];

  if (!form.title.trim()) errors.push('Enter a chore title.');
  if (!form.category.trim()) errors.push('Enter a category.');
  if (!form.instructions.trim()) errors.push('Enter instructions.');

  const duration = Number(form.estimatedDuration);

  if (!Number.isInteger(duration) || duration < 1 || duration > 2147483647) {
    errors.push('Enter a positive whole number of minutes.');
  }

  const points = Number(form.completionPoints);
  if (!Number.isInteger(points) || points < 10 || points > 100) {
    errors.push('Enter a whole number of completion points from 10 to 100.');
  }

  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(form.dueTime)) {
    errors.push(scheduleError('dueTime'));
  }

  if (!members.includes(form.assigneeId)) {
    errors.push('Choose a roommate from your household.');
  }

  const dueDate =
    form.type === 'recurring' ? form.recurrenceStartDate : form.dueDate;

  try {
    getWeekStart(dueDate);
  } catch {
    errors.push(
      scheduleError(
        form.type === 'recurring' ? 'recurrenceStartDate' : 'dueDate',
      ),
    );
  }

  if (
    form.type === 'recurring' &&
    !['daily', 'weekly', 'monthly'].includes(form.frequency)
  ) {
    errors.push('Choose a valid recurrence frequency.');
  }

  return errors;
}

function AddChorePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { household, loading } = useHousehold();

  const [form, setForm] = useState({
    title: '',
    category: '',
    assigneeId: '',
    instructions: '',
    estimatedDuration: '',
    completionPoints: '10',
    dueTime: '',
    dueDate: '',
    type: 'one-time',
    frequency: 'weekly',
    recurrenceStartDate: '',
  });
  const [errors, setErrors] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (loading) {
    return <main className="app-page">Loading household...</main>;
  }

  if (!household) {
    return <Navigate to="/no-household" replace />;
  }

  function handleChange(event) {
    const { name, value } = event.target;
    if (
      name === 'completionPoints' &&
      (!/^\d{0,3}$/.test(value) || Number(value) > 100)
    ) {
      return;
    }
    setForm((current) => ({ ...current, [name]: value }));
    setErrors([]);
  }

  function scheduleProps(name) {
    return {
      defaultValue: form[name],
      onChange: handleChange,
      onClick: openNativePicker,
      'aria-invalid': errors.includes(scheduleError(name)),
      'aria-describedby': `${name}-help`,
    };
  }

  function scheduleHint(name) {
    const invalid = errors.includes(scheduleError(name));
    return (
      <p id={`${name}-help`} className="form-field-hint">
        {invalid && <strong>{scheduleError(name)} </strong>}
        {name === 'dueTime'
          ? 'Enter hours and minutes, with AM or PM if shown, or use the time picker.'
          : 'Type the date in the order shown or use the calendar picker.'}
      </p>
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (isSubmitting) return;

    const recurring = form.type === 'recurring';
    const dateName = recurring ? 'recurrenceStartDate' : 'dueDate';
    const { dueTime: time, [dateName]: date } = event.currentTarget.elements;
    const dueTime = time.validity.valid ? time.value : '';
    const dueDate = date.validity.valid ? date.value : '';
    const validationErrors = validateForm(
      { ...form, dueTime, [dateName]: dueDate },
      household.members,
    );

    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    setErrors([]);
    setIsSubmitting(true);

    try {
      await createChore(household.id, {
        title: form.title.trim(),
        category: form.category.trim(),
        instructions: form.instructions.trim(),
        estimatedDuration: Number(form.estimatedDuration),
        completionPoints: Number(form.completionPoints),
        dueTime,
        assigneeId: form.assigneeId,
        dueDate,
        recurrenceFrequency: recurring ? form.frequency : 'one-time',
        recurrenceStartDate: recurring ? dueDate : null,
      });
    } catch (error) {
      setErrors([error.message || 'Unable to create chore.']);
      setIsSubmitting(false);
      return;
    }

    navigate('/household', {
      replace: true,
      state: {
        choreCreated: true,
        weekStart: getWeekStart(dueDate),
      },
    });
  }

  return (
    <main className="app-page">
      <section className="app-card add-chore-card">
        <Navbar />

        <section className="add-chore-intro">
          <p className="eyebrow">HOUSEHOLD CHORES</p>
          <h1 className="page-title">Add chore</h1>
          <p className="page-subtitle">Create a chore for {household.name}!</p>
        </section>

        <form
          className="add-chore-form"
          onSubmit={handleSubmit}
          noValidate
          aria-busy={isSubmitting}
        >
          {errors.length > 0 && (
            <div className="form-error" role="alert">
              <p>Please check the following:</p>
              <ul>
                {errors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            </div>
          )}

          <fieldset disabled={isSubmitting}>
            <label htmlFor="chore-title">Chore title</label>
            <input
              id="chore-title"
              name="title"
              value={form.title}
              onChange={handleChange}
              required
            />

            <label htmlFor="chore-category">Category</label>
            <input
              id="chore-category"
              name="category"
              placeholder="For example, Kitchen"
              value={form.category}
              onChange={handleChange}
              required
            />

            <label htmlFor="chore-assignee">
              {form.type === 'recurring'
                ? 'First assigned roommate'
                : 'Assigned roommate'}
            </label>
            <select
              id="chore-assignee"
              name="assigneeId"
              value={form.assigneeId}
              onChange={handleChange}
              required
            >
              <option value="">Choose a roommate</option>
              {household.members.map((id, index) => (
                <option key={id} value={id}>
                  {id === user.id
                    ? `${user.name} (You)`
                    : `Roommate ${index + 1}`}
                </option>
              ))}
            </select>

            {form.type === 'recurring' && (
              <p className="form-field-hint">
                This roommate receives the first occurrence. Future occurrences
                rotate through the household members.
              </p>
            )}

            <label htmlFor="chore-instructions">Instructions</label>
            <textarea
              id="chore-instructions"
              name="instructions"
              rows={4}
              value={form.instructions}
              onChange={handleChange}
              required
            />

            <label htmlFor="chore-duration">Estimated duration (minutes)</label>
            <input
              id="chore-duration"
              name="estimatedDuration"
              type="number"
              min="1"
              max="2147483647"
              step="1"
              value={form.estimatedDuration}
              onChange={handleChange}
              required
            />

            <label htmlFor="chore-points">Completion points (10–100)</label>
            <input
              id="chore-points"
              name="completionPoints"
              type="text"
              inputMode="numeric"
              maxLength={3}
              value={form.completionPoints}
              onChange={handleChange}
              required
            />

            <label htmlFor="chore-due-time">Due time</label>
            <input
              id="chore-due-time"
              name="dueTime"
              type="time"
              step="60"
              {...scheduleProps('dueTime')}
              required
            />
            {scheduleHint('dueTime')}

            <label htmlFor="chore-type">Chore type</label>
            <select
              id="chore-type"
              name="type"
              value={form.type}
              onChange={handleChange}
            >
              <option value="one-time">One-time chore</option>
              <option value="recurring">Recurring chore</option>
            </select>

            {form.type === 'one-time' ? (
              <>
                <label htmlFor="chore-due-date">Due date</label>
                <input
                  key="dueDate"
                  id="chore-due-date"
                  name="dueDate"
                  type="date"
                  {...scheduleProps('dueDate')}
                  required
                />
                {scheduleHint('dueDate')}
              </>
            ) : (
              <>
                <label htmlFor="chore-frequency">Frequency</label>
                <select
                  id="chore-frequency"
                  name="frequency"
                  value={form.frequency}
                  onChange={handleChange}
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>

                <label htmlFor="chore-start-date">
                  Recurrence start date / first due date
                </label>
                <input
                  key="recurrenceStartDate"
                  id="chore-start-date"
                  name="recurrenceStartDate"
                  type="date"
                  {...scheduleProps('recurrenceStartDate')}
                  required
                />
                {scheduleHint('recurrenceStartDate')}
              </>
            )}

            <div className="add-chore-actions">
              <button
                type="submit"
                className="primary-button"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Saving chore...' : 'Save chore'}
              </button>

              <button
                type="button"
                className="secondary-button"
                onClick={() => navigate('/household')}
              >
                Cancel
              </button>
            </div>
          </fieldset>

          <p role="status">
            {isSubmitting ? 'Saving your chore. Please wait.' : ''}
          </p>
        </form>
      </section>
    </main>
  );
}

export default AddChorePage;
