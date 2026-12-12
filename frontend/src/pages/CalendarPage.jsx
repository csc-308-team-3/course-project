import { useEffect, useMemo, useState } from 'react';
import CalendarGrid from '../components/calendar/CalendarGrid';
import CalendarToolbar from '../components/calendar/CalendarToolbar';
import HouseholdHeading from '../components/HouseholdHeading';
import Navbar from '../components/Navbar';
import { useHousehold } from '../context/HouseholdContext';
import { getLeaderboard } from '../services/leaderboard';

const apiBaseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function getMonthRange(month) {
  const startDate = new Date(month.getFullYear(), month.getMonth(), 1);
  const endDate = new Date(month.getFullYear(), month.getMonth() + 1, 0);

  return {
    startDate: formatDate(startDate),
    endDate: formatDate(endDate),
  };
}

function getCalendarDays(month) {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1);
  const daysInMonth = new Date(
    month.getFullYear(),
    month.getMonth() + 1,
    0,
  ).getDate();

  const emptyDaysBeforeMonth = Array(firstDay.getDay()).fill(null);
  const monthDays = Array.from({ length: daysInMonth }, (_, index) => {
    const date = new Date(month.getFullYear(), month.getMonth(), index + 1);

    return {
      dayNumber: index + 1,
      date: formatDate(date),
      isToday: formatDate(date) === formatDate(new Date()),
    };
  });

  return [...emptyDaysBeforeMonth, ...monthDays];
}

function CalendarPage() {
  const { household } = useHousehold();
  const householdId = household.id;
  const [selectedMonth, setSelectedMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const [selectedRoommate, setSelectedRoommate] = useState('');
  const [roster, setRoster] = useState(null);
  const [chores, setChores] = useState([]);
  const [calendarError, setCalendarError] = useState('');
  const [calendarLoading, setCalendarLoading] = useState(true);

  const { startDate, endDate } = getMonthRange(selectedMonth);
  const calendarDays = getCalendarDays(selectedMonth);

  const monthTitle = selectedMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const currentRoster = roster?.householdId === householdId ? roster : null;

  const choresByDate = useMemo(() => {
    return chores.reduce((groupedChores, chore) => {
      if (!groupedChores[chore.dueDate]) {
        groupedChores[chore.dueDate] = [];
      }

      groupedChores[chore.dueDate].push(chore);
      return groupedChores;
    }, {});
  }, [chores]);

  useEffect(() => {
    let active = true;

    getLeaderboard(householdId)
      .then(({ members }) => {
        if (active) {
          const options = [...members].sort((first, second) =>
            first.name.localeCompare(second.name),
          );
          setRoster({ householdId, options });
        }
      })
      .catch(() => {
        if (active)
          setRoster({ householdId, error: 'Unable to load roommates.' });
      });

    return () => {
      active = false;
    };
  }, [householdId]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function loadCalendar() {
      setCalendarLoading(true);
      setCalendarError('');

      try {
        const searchParams = new URLSearchParams({
          startDate,
          endDate,
        });

        if (selectedRoommate) {
          searchParams.set('roommateId', selectedRoommate);
        }

        const response = await fetch(
          `${apiBaseUrl}/api/households/${householdId}/calendar?${searchParams}`,
          { credentials: 'include', signal },
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Unable to load the calendar.');
        }

        if (!signal.aborted) setChores(data.chores);
      } catch (error) {
        if (signal.aborted) return;
        setChores([]);
        setCalendarError(error.message);
      } finally {
        if (!signal.aborted) setCalendarLoading(false);
      }
    }

    loadCalendar();
    return () => controller.abort();
  }, [endDate, householdId, selectedRoommate, startDate]);

  function changeMonth(monthOffset) {
    setSelectedMonth(
      (currentMonth) =>
        new Date(
          currentMonth.getFullYear(),
          currentMonth.getMonth() + monthOffset,
          1,
        ),
    );
  }

  return (
    <main className="app-page household-page">
      <div className="bubble bubble-one" />
      <div className="bubble bubble-two" />
      <div className="sparkle sparkle-one">✦</div>
      <div className="sparkle sparkle-two">✦</div>

      <section className="app-card household-card calendar-card">
        <Navbar />

        <HouseholdHeading
          name={household.name}
          eyebrow="HOUSEHOLD CHORE CALENDAR"
          className="calendar-intro"
        >
          <p className="page-subtitle">
            See what is coming up and keep everyone on the same page.
          </p>
        </HouseholdHeading>

        <section className="calendar-section">
          <CalendarToolbar
            monthTitle={monthTitle}
            roommateOptions={currentRoster?.options ?? []}
            selectedRoommate={selectedRoommate}
            onChangeMonth={changeMonth}
            onChangeRoommate={setSelectedRoommate}
          />

          {currentRoster?.error && <p role="status">{currentRoster.error}</p>}

          {calendarLoading && <p>Loading calendar...</p>}

          {calendarError && <p>{calendarError}</p>}

          {!calendarLoading && !calendarError && (
            <CalendarGrid days={calendarDays} choresByDate={choresByDate} />
          )}
        </section>
      </section>
    </main>
  );
}

export default CalendarPage;
