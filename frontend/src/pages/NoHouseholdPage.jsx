import { useNavigate } from 'react-router-dom';
import PageDecorations from '../components/PageDecorations';
import CreateHouseholdForm from '../components/onboarding/CreateHouseholdForm';
import JoinHouseholdForm from '../components/onboarding/JoinHouseholdForm';
import Navbar from '../components/Navbar';
import { useHousehold } from '../context/HouseholdContext';

function NoHouseholdPage() {
  const navigate = useNavigate();
  const { createHousehold, joinHousehold } = useHousehold();

  function goToHousehold() {
    navigate('/household');
  }

  return (
    <main className="app-page no-household-page">
      <PageDecorations />

      <section className="app-card no-household-card">
        <Navbar />

        <div className="no-household-content">
          <p className="eyebrow">WELCOME TO CHOREMATE</p>
          <h1 className="page-title">No household yet</h1>
          <p className="page-subtitle">
            Enter an invite code to join your roommates!
          </p>

          <JoinHouseholdForm
            joinHousehold={joinHousehold}
            onSuccess={goToHousehold}
          />

          <div className="divider">
            <span />
            <p>OR</p>
            <span />
          </div>

          <CreateHouseholdForm
            createHousehold={createHousehold}
            onSuccess={goToHousehold}
          />
        </div>
      </section>
    </main>
  );
}

export default NoHouseholdPage;
