import { useEffect, useState } from 'react';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { useHousehold } from '../context/HouseholdContext';
import { getBoardOfShame } from '../services/boardOfShame';

function formatDate(value) {
  return new Date(value).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

// Counts missed chores per roommate, most missed first.
function tallyByRoommate(missedChores) {
  const tally = new Map();

  for (const chore of missedChores) {
    const entry = tally.get(chore.userId) ?? {
      userId: chore.userId,
      userName: chore.userName,
      count: 0,
    };
    entry.count += 1;
    tally.set(chore.userId, entry);
  }

  return [...tally.values()].sort(
    (a, b) => b.count - a.count || a.userName.localeCompare(b.userName),
  );
}

function BoardOfShamePage() {
  const { user } = useAuth();
  const { household } = useHousehold();
  const householdId = household?.id ?? user?.householdId;
  const [missedChores, setMissedChores] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!householdId) {
      return;
    }

    async function loadBoard() {
      try {
        setError('');
        const data = await getBoardOfShame(householdId);
        setMissedChores(data.missedChores);
      } catch (loadError) {
        setMissedChores(null);
        setError(loadError.message);
      }
    }

    loadBoard();
  }, [householdId]);

  const tally = missedChores ? tallyByRoommate(missedChores) : [];

  return (
    <main className="app-page shame-page">
      <div className="bubble bubble-one" />
      <div className="bubble bubble-two" />
      <div className="sparkle sparkle-one">✦</div>
      <div className="sparkle sparkle-two">✦</div>

      <section className="app-card shame-page-card">
        <Navbar />

        <section className="shame-content">
          <div className="shame-intro">
            <p className="eyebrow">BOARD OF SHAME</p>
            <h1 className="page-title">Chores that slipped</h1>
            <p className="page-subtitle">
              A chore lands here once its due time passes and it still
              isn&apos;t done. It stays on the board even if it&apos;s finished
              late.
            </p>
          </div>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {!error && !missedChores && <p>Loading board of shame…</p>}

          {missedChores && missedChores.length === 0 && (
            <section className="shame-empty-state">
              <div className="shame-empty-icon">🎉</div>
              <h2>No missed chores</h2>
              <p>Everyone has finished their chores on time. Keep it up!</p>
            </section>
          )}

          {missedChores && missedChores.length > 0 && (
            <>
              <section
                className="shame-tally"
                aria-label="Missed chores by roommate"
              >
                {tally.map((entry) => (
                  <article
                    className={
                      entry.userId === user?.id
                        ? 'shame-tally-item shame-tally-self'
                        : 'shame-tally-item'
                    }
                    key={entry.userId}
                  >
                    <strong>{entry.count}</strong>
                    <span>
                      {entry.userId === user?.id ? 'You' : entry.userName}
                    </span>
                  </article>
                ))}
              </section>

              <section className="shame-list">
                <div className="shame-list-labels">
                  <span>Chore</span>
                  <span>Roommate</span>
                  <span>Missed</span>
                  <span>Status</span>
                </div>

                {missedChores.map((chore) => (
                  <article className="shame-row" key={chore.choreInstanceId}>
                    <strong>{chore.title}</strong>
                    <span>{chore.userName}</span>
                    <span>{formatDate(chore.missedAt)}</span>
                    {chore.completedAt ? (
                      <span className="shame-status shame-status-late">
                        Done late · {formatDate(chore.completedAt)}
                      </span>
                    ) : (
                      <span className="shame-status shame-status-open">
                        Still not done
                      </span>
                    )}
                  </article>
                ))}
              </section>
            </>
          )}
        </section>
      </section>
    </main>
  );
}

export default BoardOfShamePage;
