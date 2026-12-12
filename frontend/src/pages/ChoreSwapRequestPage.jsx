import { useEffect, useState } from 'react';
import {
  Navigate,
  useLocation,
  useNavigate,
  useParams,
} from 'react-router-dom';
import SwapRequestForm from '../components/chores/SwapRequestForm';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { useHousehold } from '../context/HouseholdContext';
import { getLeaderboard } from '../services/leaderboard';
import { createChoreSwapRequest } from '../services/choreSwapRequests';

function ChoreSwapRequestPage() {
  const { choreInstanceId } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { household } = useHousehold();
  const [roommates, setRoommates] = useState([]);
  const [roommateError, setRoommateError] = useState('');
  const [loading, setLoading] = useState(true);
  const chore = state?.chore;
  const hasChore = Boolean(chore);

  useEffect(() => {
    if (!hasChore) {
      return;
    }

    async function loadRoommates() {
      try {
        const leaderboard = await getLeaderboard(household.id);
        setRoommates(
          leaderboard.members.filter((roommate) => roommate.id !== user.id),
        );
      } catch (loadError) {
        setRoommateError(loadError.message);
      } finally {
        setLoading(false);
      }
    }

    loadRoommates();
  }, [hasChore, household.id, user.id]);

  if (!chore) {
    return <Navigate to="/household" replace />;
  }

  async function submitRequest(recipientId) {
    await createChoreSwapRequest(household.id, choreInstanceId, recipientId);
    navigate('/household');
  }

  return (
    <main className="app-page">
      <section className="app-card chore-swap-card">
        <Navbar />

        <section className="chore-swap-content">
          <p className="eyebrow">CHORE SWAP REQUEST</p>
          <h1 className="page-title chore-swap-title">Swap {chore.title}</h1>
          <p className="page-subtitle">Due {chore.dueDate}</p>

          <SwapRequestForm
            key={choreInstanceId}
            roommates={roommates}
            loading={loading}
            loadError={roommateError}
            onSubmit={submitRequest}
            onCancel={() => navigate('/household')}
          />
        </section>
      </section>
    </main>
  );
}

export default ChoreSwapRequestPage;
