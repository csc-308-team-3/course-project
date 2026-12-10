import styles from './WeekSelector.module.css';

export default function WeekSelector({ selectedWeek, weekOptions, onChange }) {
  return (
    <div className={styles.weekPicker}>
      <select
        className={styles.weekSelector}
        value={selectedWeek}
        onChange={(event) => onChange(event.target.value)}
        aria-label="Choose a week"
      >
        {weekOptions.map((week) => (
          <option key={week.value} value={week.value}>
            {week.label}
          </option>
        ))}
      </select>

      <span className={styles.dropdownArrow} aria-hidden="true">
        ▼
      </span>
    </div>
  );
}
