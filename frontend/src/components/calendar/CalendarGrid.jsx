import CalendarDay from './CalendarDay';
import styles from './CalendarGrid.module.css';

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarGrid({ days, choresByDate }) {
  return (
    <div className={styles.grid}>
      {weekdays.map((dayName) => (
        <p className={styles.dayName} key={dayName}>
          {dayName}
        </p>
      ))}
      {days.map((day, index) => (
        <CalendarDay
          key={day?.date ?? `empty-${index}`}
          day={day}
          chores={day ? (choresByDate[day.date] ?? []) : []}
        />
      ))}
    </div>
  );
}
