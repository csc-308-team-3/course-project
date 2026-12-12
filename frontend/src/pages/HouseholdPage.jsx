import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import ChoreRotationPanel from '../components/household/ChoreRotationPanel';
import HouseholdHeader from '../components/household/HouseholdHeader';
import WeekSelector from '../components/household/WeekSelector';
import IncomingSwapRequests from '../components/household/IncomingSwapRequests';
import WeeklyChoreBoard from '../components/household/WeeklyChoreBoard';
import WeeklyAnnouncement from '../components/household/WeeklyAnnouncement';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { useHousehold } from '../context/HouseholdContext';
import {
  cancelChoreSwapRequest,
  getIncomingChoreSwapRequests,
  getOutgoingChoreSwapRequests,
  respondToChoreSwapRequest,
} from '../services/choreSwapRequests';

const apiBaseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function getCurrentWeekStart() {
  const today = new Date();
  const weekStart = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );

  const daysSinceMonday = (weekStart.getDay() + 6) % 7;
  weekStart.setDate(weekStart.getDate() - daysSinceMonday);

  return weekStart;
}

function formatWeekLabel(weekStart) {
  const weekEnd = addDays(weekStart, 6);

  const startLabel = weekStart.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
  });
  const endLabel = weekEnd.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
  });

  return `Week of ${startLabel} – ${endLabel}`;
}

function getWeekOptions(selectedWeek) {
  const currentWeekStart = getCurrentWeekStart();

  const options = [-2, -1, 0, 1, 2].map((weekOffset) => {
    const weekStart = addDays(currentWeekStart, weekOffset * 7);

    return {
      value: formatDate(weekStart),
      label: formatWeekLabel(weekStart),
    };
  });

  // A newly created chore can be due outside the default range, so keep its
  // week selectable after returning from the Add Chore page.
  if (!options.some((option) => option.value === selectedWeek)) {
    const [year, month, day] = selectedWeek.split('-').map(Number);
    options.push({
      value: selectedWeek,
      label: formatWeekLabel(new Date(year, month - 1, day)),
    });
    options.sort((a, b) => a.value.localeCompare(b.value));
  }

  return options;
}

function HouseholdPage() {
  const location = useLocation();
  const [selectedWeek, setSelectedWeek] = useState(
    () => location.state?.weekStart ?? formatDate(getCurrentWeekStart()),
  );
  const weekOptions = getWeekOptions(selectedWeek);
  const [board, setBoard] = useState(null);
  const [boardError, setBoardError] = useState('');
  const [boardLoading, setBoardLoading] = useState(true);
  const [boardVersion, setBoardVersion] = useState(0);
  const [incomingChoreSwapRequests, setIncomingChoreSwapRequests] = useState(
    [],
  );
  const [outgoingChoreSwapRequests, setOutgoingChoreSwapRequests] = useState(
    [],
  );
  const [choreSwapRequestError, setChoreSwapRequestError] = useState('');
  const [choreSwapRequestVersion, setChoreSwapRequestVersion] = useState(0);
  const { household } = useHousehold();
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    async function loadBoard() {
      setBoardLoading(true);
      setBoardError('');

      try {
        const response = await fetch(
          `${apiBaseUrl}/api/households/${household.id}/chore-board?weekStart=${selectedWeek}`,
          { credentials: 'include' },
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Unable to load the chore board.');
        }

        setBoard(data);
      } catch (error) {
        setBoard(null);
        setBoardError(error.message);
      } finally {
        setBoardLoading(false);
      }
    }

    loadBoard();
  }, [household.id, selectedWeek, boardVersion]);

  useEffect(() => {
    async function loadChoreSwapRequests() {
      try {
        const [incoming, outgoing] = await Promise.all([
          getIncomingChoreSwapRequests(household.id),
          getOutgoingChoreSwapRequests(household.id),
        ]);
        setIncomingChoreSwapRequests(incoming.choreSwapRequests);
        setOutgoingChoreSwapRequests(outgoing.choreSwapRequests);
      } catch (error) {
        setChoreSwapRequestError(error.message);
      }
    }

    loadChoreSwapRequests();
  }, [household.id, choreSwapRequestVersion]);

  async function respondToRequest(requestId, action) {
    setChoreSwapRequestError('');

    try {
      await respondToChoreSwapRequest(household.id, requestId, action);
    } catch (error) {
      setChoreSwapRequestError(error.message);
    } finally {
      setChoreSwapRequestVersion((version) => version + 1);
      setBoardVersion((version) => version + 1);
    }
  }

  async function cancelRequest(requestId) {
    setChoreSwapRequestError('');

    try {
      await cancelChoreSwapRequest(household.id, requestId);
    } catch (error) {
      setChoreSwapRequestError(error.message);
    } finally {
      setChoreSwapRequestVersion((version) => version + 1);
    }
  }

  return (
    <main className="app-page household-page">
      <div className="bubble bubble-one" />
      <div className="bubble bubble-two" />
      <div className="sparkle sparkle-one">✦</div>
      <div className="sparkle sparkle-two">✦</div>

      <section className="app-card household-card">
        <Navbar />

        {location.state?.choreCreated && (
          <p className="chore-success" role="status">
            Chore created successfully.
          </p>
        )}

        <HouseholdHeader
          name={household.name}
          inviteCode={household.inviteCode}
        >
          <WeekSelector
            selectedWeek={selectedWeek}
            weekOptions={weekOptions}
            onChange={setSelectedWeek}
          />
        </HouseholdHeader>

        <section className="board-section">
          <div className="section-heading">
            <WeeklyAnnouncement
              key={`${household.id}:${selectedWeek}`}
              householdId={household.id}
              weekStart={selectedWeek}
            />

            <Link
              to="/household/chores/new"
              className="small-primary-button"
              style={{ textDecoration: 'none' }}
            >
              + Add chore
            </Link>
          </div>

          {choreSwapRequestError && (
            <p className="form-error">{choreSwapRequestError}</p>
          )}

          <IncomingSwapRequests
            requests={incomingChoreSwapRequests}
            onRespond={respondToRequest}
          />

          <ChoreRotationPanel
            household={household}
            user={user}
            onAssignmentsGenerated={() =>
              setBoardVersion((version) => version + 1)
            }
          />

          <WeeklyChoreBoard
            board={board}
            loading={boardLoading}
            error={boardError}
            userId={user?.id}
            outgoingRequests={outgoingChoreSwapRequests}
            onCancelRequest={cancelRequest}
            onSwap={(chore) =>
              navigate(`/household/chore-swap-requests/${chore.id}`, {
                state: { chore },
              })
            }
          />
        </section>
      </section>
    </main>
  );
}

export default HouseholdPage;
