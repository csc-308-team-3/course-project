import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Leaderboard from '../components/awards/Leaderboard';
import PointsSummary from '../components/awards/PointsSummary';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { getLeaderboard } from '../services/leaderboard';

function AwardsPage() {
  const { user } = useAuth();
  const [leaderboard, setLeaderboard] = useState(null);
  const [error, setError] = useState('');
  const householdId = user?.householdId;

  useEffect(() => {
    if (!householdId) {
      setLeaderboard(null);
      return;
    }

    async function loadLeaderboard() {
      try {
        setError('');
        setLeaderboard(await getLeaderboard(householdId));
      } catch (loadError) {
        setLeaderboard(null);
        setError(loadError.message);
      }
    }

    loadLeaderboard();
  }, [householdId]);

  const currentMember = leaderboard?.members.find(
    (member) => member.id === user?.id,
  );
  const leadingPoints = leaderboard?.members[0]?.points ?? 0;
  const pointsBehind = Math.max(
    leadingPoints - (currentMember?.points ?? 0),
    0,
  );

  return (
    <main className="app-page awards-page">
      <div className="bubble bubble-one" />
      <div className="bubble bubble-two" />
      <div className="sparkle sparkle-one">✦</div>
      <div className="sparkle sparkle-two">✦</div>

      <section className="app-card awards-page-card">
        <Navbar />

        {householdId ? (
          <section className="awards-content">
            <div className="awards-intro">
              <p className="eyebrow">HOUSEHOLD AWARDS</p>
              <h1 className="page-title">Do your chores, mate!</h1>
              <p className="page-subtitle">
                Every completed chore earns you points to your household
                leaderboard.
              </p>
            </div>

            {error && <p className="form-error">{error}</p>}
            {!error && !leaderboard && <p>Loading leaderboard…</p>}

            {leaderboard && (
              <>
                <PointsSummary
                  score={currentMember?.points ?? 0}
                  pointsBehind={pointsBehind}
                />

                <Leaderboard
                  householdName={leaderboard.householdName}
                  members={leaderboard.members}
                />
              </>
            )}
          </section>
        ) : (
          <section className="awards-empty-state">
            <div className="awards-empty-icon">🏆</div>
            <p className="eyebrow">HOUSEHOLD AWARDS</p>
            <h1 className="page-title">Your leaderboard awaits</h1>
            <p className="page-subtitle">
              Join a household to earn points, celebrate chores, and climb the
              leaderboard with your roommates.
            </p>
            <Link
              className="primary-button awards-join-button"
              to="/no-household"
            >
              Join a household
            </Link>
          </section>
        )}
      </section>
    </main>
  );
}

export default AwardsPage;
