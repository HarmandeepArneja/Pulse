import { Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import EmployeeDashboard from './pages/EmployeeDashboard';
import ManagerDashboard from './pages/ManagerDashboard';
import CompanyOverview from './pages/CompanyOverview';
import AnalyticsReport from './pages/AnalyticsReport';
import IntegrationHub from './pages/IntegrationHub';
import AppLayout from './components/AppLayout';
import RequireAuth from './components/auth/RequireAuth';

// Routes are nested by access level: each RequireAuth guards every route
// inside it, so a new page can't accidentally be left unprotected.
function App() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Routes>
        {/* "/*" lets Clerk handle its own sub-steps such as /login/factor-one */}
        <Route path="/login/*" element={<Login />} />

        <Route element={<RequireAuth />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<EmployeeDashboard />} />

            <Route element={<RequireAuth minimumRole="MANAGER" />}>
              <Route path="/manager" element={<ManagerDashboard />} />
              <Route path="/analytics" element={<AnalyticsReport />} />
            </Route>

            <Route element={<RequireAuth minimumRole="ADMIN" />}>
              <Route path="/company" element={<CompanyOverview />} />
              <Route path="/integrations" element={<IntegrationHub />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </div>
  );
}

export default App;
