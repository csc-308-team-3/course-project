import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ChoreProvider } from './context/ChoreContext';
import { HouseholdProvider, useHousehold } from './context/HouseholdContext';
import ChoreDetailsPage from './pages/ChoreDetailsPage';
import ChoreSwapRequestPage from './pages/ChoreSwapRequestPage';
import HouseholdPage from './pages/HouseholdPage';
import CalendarPage from './pages/CalendarPage';
import LoginPage from './pages/LoginPage';
import NoHouseholdPage from './pages/NoHouseholdPage';
import ProfilePage from './pages/ProfilePage';
import RegisterPage from './pages/RegisterPage';
import AwardsPage from './pages/AwardsPage';
import AddChorePage from './pages/AddChorePage';
import ChoreStatisticsPage from './pages/ChoreStatisticsPage';
import ChoreHistoryPage from './pages/ChoreHistoryPage';
import BoardOfShamePage from './pages/BoardOfShamePage';
import SkipTicketsPage from './pages/SkipTicketsPage';

function HouseholdRoute({ children }) {
  const { user } = useAuth();
  const { hasHousehold, loading } = useHousehold();

  if (loading) {
    return <main className="app-page">Loading household...</main>;
  }

  return user?.householdId || hasHousehold ? (
    (children ?? <HouseholdPage />)
  ) : (
    <Navigate to="/no-household" replace />
  );
}

function CalendarRoute() {
  const { user } = useAuth();
  const { hasHousehold, loading } = useHousehold();

  if (loading) {
    return <main className="app-page">Loading household...</main>;
  }

  return user?.householdId || hasHousehold ? (
    <CalendarPage />
  ) : (
    <Navigate to="/no-household" replace />
  );
}

function ProtectedRoute({ children }) {
  const { isLoading, user } = useAuth();

  if (isLoading) {
    return null;
  }

  return user ? children : <Navigate to="/" replace />;
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ChoreProvider>
          <HouseholdProvider>
            <Routes>
              <Route path="/" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route
                path="/no-household"
                element={
                  <ProtectedRoute>
                    <NoHouseholdPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/household"
                element={
                  <ProtectedRoute>
                    <HouseholdRoute />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/household/chores/new"
                element={
                  <ProtectedRoute>
                    <HouseholdRoute>
                      <AddChorePage />
                    </HouseholdRoute>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/calendar"
                element={
                  <ProtectedRoute>
                    <CalendarRoute />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/chores/:instanceId"
                element={
                  <ProtectedRoute>
                    <HouseholdRoute>
                      <ChoreDetailsPage />
                    </HouseholdRoute>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/household/chore-swap-requests/:choreInstanceId"
                element={
                  <ProtectedRoute>
                    <HouseholdRoute>
                      <ChoreSwapRequestPage />
                    </HouseholdRoute>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/board-of-shame"
                element={
                  <ProtectedRoute>
                    <HouseholdRoute>
                      <BoardOfShamePage />
                    </HouseholdRoute>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/skip-tickets"
                element={
                  <ProtectedRoute>
                    <HouseholdRoute>
                      <SkipTicketsPage />
                    </HouseholdRoute>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/awards"
                element={
                  <ProtectedRoute>
                    <AwardsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/household/statistics"
                element={
                  <ProtectedRoute>
                    <HouseholdRoute>
                      <ChoreStatisticsPage />
                    </HouseholdRoute>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/household/chores/:choreId/history"
                element={
                  <ProtectedRoute>
                    <HouseholdRoute>
                      <ChoreHistoryPage />
                    </HouseholdRoute>
                  </ProtectedRoute>
                }
              />
            </Routes>
          </HouseholdProvider>
        </ChoreProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
