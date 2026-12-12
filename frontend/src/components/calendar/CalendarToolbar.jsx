import styles from './CalendarToolbar.module.css';

export default function CalendarToolbar({
  monthTitle,
  roommateOptions,
  selectedRoommate,
  onChangeMonth,
  onChangeRoommate,
}) {
  return (
    <div className={styles.toolbar}>
      <div className={styles.monthControls}>
        <button
          type="button"
          className={styles.arrowButton}
          onClick={() => onChangeMonth(-1)}
          aria-label="Show previous month"
        >
          ←
        </button>

        <h2>{monthTitle}</h2>

        <button
          type="button"
          className={styles.arrowButton}
          onClick={() => onChangeMonth(1)}
          aria-label="Show next month"
        >
          →
        </button>
      </div>

      <label className={styles.filter}>
        <span>Show</span>
        <select
          value={selectedRoommate}
          onChange={(event) => onChangeRoommate(event.target.value)}
        >
          <option value="">Everyone</option>
          {roommateOptions.map((roommate) => (
            <option key={roommate.id} value={roommate.id}>
              {roommate.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
