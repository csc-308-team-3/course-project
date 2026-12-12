import { useState } from 'react';
import {
  generateChoreRotations,
  getToday,
  getWeekStart,
} from '../../services/chores';
import styles from './ChoreRotationPanel.module.css';

function addDaysToDateString(dateString, days) {
  const date = new Date(`${dateString}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}

function ChoreRotationPanel({ household, user, onAssignmentsGenerated }) {
  const [rotationStartDate, setRotationStartDate] = useState(() =>
    getWeekStart(getToday()),
  );
  const [rotationEndDate, setRotationEndDate] = useState(() =>
    addDaysToDateString(getWeekStart(getToday()), 28),
  );
  const [rotationResult, setRotationResult] = useState(null);
  const [rotationError, setRotationError] = useState('');
  const [isGeneratingRotations, setIsGeneratingRotations] = useState(false);

  function getAssigneeLabel(assigneeId) {
    if (assigneeId === user?.id) {
      return `${user.name} (You)`;
    }

    const memberIndex = household.members.indexOf(assigneeId);

    return memberIndex >= 0
      ? `Roommate ${memberIndex + 1}`
      : 'Household member';
  }

  async function handleGenerateRotations(event) {
    event.preventDefault();

    if (!rotationStartDate || !rotationEndDate) {
      setRotationError('Choose both a start date and an end date.');
      return;
    }

    if (rotationStartDate > rotationEndDate) {
      setRotationError('The start date must be on or before the end date.');
      return;
    }

    setRotationError('');
    setRotationResult(null);
    setIsGeneratingRotations(true);

    try {
      const result = await generateChoreRotations(
        household.id,
        rotationStartDate,
        rotationEndDate,
      );

      setRotationResult(result);
      onAssignmentsGenerated();
    } catch (error) {
      setRotationError(
        error.message || 'Unable to generate upcoming chore assignments.',
      );
    } finally {
      setIsGeneratingRotations(false);
    }
  }

  return (
    <section
      className={styles.rotationPanel}
      aria-labelledby="rotation-panel-title"
    >
      <div className={styles.heading}>
        <p className="eyebrow">RECURRING CHORES</p>
        <h2 id="rotation-panel-title">Upcoming chore rotations</h2>
        <p>Generate upcoming assignments for all recurring household chores.</p>
      </div>

      <form
        className={styles.form}
        onSubmit={handleGenerateRotations}
        noValidate
      >
        <fieldset disabled={isGeneratingRotations}>
          <label htmlFor="rotation-start-date">Start date</label>
          <input
            id="rotation-start-date"
            type="date"
            value={rotationStartDate}
            onChange={(event) => setRotationStartDate(event.target.value)}
            required
          />

          <label htmlFor="rotation-end-date">End date</label>
          <input
            id="rotation-end-date"
            type="date"
            value={rotationEndDate}
            onChange={(event) => setRotationEndDate(event.target.value)}
            required
          />

          <button
            type="submit"
            className={`small-primary-button ${styles.generateButton}`}
          >
            {isGeneratingRotations
              ? 'Generating assignments...'
              : 'Generate assignments'}
          </button>
        </fieldset>
      </form>

      {rotationError && (
        <p className="form-error" role="alert">
          {rotationError}
        </p>
      )}

      {rotationResult && (
        <div className={styles.result} role="status" aria-live="polite">
          <p className={styles.resultSummary}>
            {rotationResult.generatedCount === 1
              ? 'Generated 1 upcoming assignment.'
              : `Generated ${rotationResult.generatedCount} upcoming assignments.`}
          </p>

          {rotationResult.generatedAssignments.length > 0 && (
            <ul className={styles.assignmentList}>
              {rotationResult.generatedAssignments.map((assignment) => (
                <li key={assignment.id}>
                  <strong>{assignment.title}</strong>
                  <span>
                    {assignment.dueDate} ·{' '}
                    {getAssigneeLabel(assignment.assigneeId)}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {rotationResult.skippedChores.length > 0 && (
            <p className={styles.skippedMessage}>
              Some recurring chores could not be scheduled. Check their
              recurrence settings and try again.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

export default ChoreRotationPanel;
