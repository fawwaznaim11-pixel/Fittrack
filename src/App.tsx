import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { AuthProvider, useAuth } from './store/auth';
import { DataProvider, useData } from './store/data';
import { ToastProvider } from './store/toast';
import { Button, ConfirmProvider, Spinner } from './components/ui';
import Layout from './components/layout/Layout';
import { AuthPage, ResetPasswordPage } from './pages/Auth';
import Onboarding from './pages/Onboarding';
import Dashboard from './pages/Dashboard';
import PlanPage from './pages/Plan';
import WorkoutPage from './pages/Workout';
import LibraryPage from './pages/Library';
import EquipmentPage from './pages/Equipment';
import ProgressPage from './pages/Progress';
import MeasurementsPage from './pages/Measurements';
import NutritionPage from './pages/Nutrition';
import SettingsPage from './pages/Settings';
import RugbyPage from './pages/Rugby';
import PwaUpdate from './components/PwaUpdate';

function FullScreen({ children }: { children: React.ReactNode }) {
  return <div className="grid min-h-screen place-items-center px-4">{children}</div>;
}

function AppData() {
  const { data, status, error, reload } = useData();
  if (status === 'loading')
    return (
      <FullScreen>
        <Spinner label="Loading your training data…" />
      </FullScreen>
    );
  if (status === 'error')
    return (
      <FullScreen>
        <div className="card max-w-md text-center">
          <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-danger" />
          <h1 className="text-xl font-bold">Couldn't load your data</h1>
          <p className="mt-2 text-sm text-muted">{error}</p>
          <p className="mt-2 text-xs text-muted">If you're using Supabase, make sure supabase/schema.sql and supabase/seed.sql have been run.</p>
          <Button className="mt-5" onClick={reload}>
            Try again
          </Button>
        </div>
      </FullScreen>
    );
  if (!data.profile?.onboarded) return <Onboarding />;
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/plan" element={<PlanPage />} />
        <Route path="/workout" element={<WorkoutPage />} />
        <Route path="/library" element={<LibraryPage />} />
        <Route path="/rugby" element={<RugbyPage />} />
        <Route path="/equipment" element={<EquipmentPage />} />
        <Route path="/progress" element={<ProgressPage />} />
        <Route path="/measurements" element={<MeasurementsPage />} />
        <Route path="/nutrition" element={<NutritionPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

function Gate() {
  const { user, loading, recovering } = useAuth();
  const loc = useLocation();
  if (loading)
    return (
      <FullScreen>
        <Spinner />
      </FullScreen>
    );
  if (recovering || (user && loc.pathname === '/reset-password' && recovering)) return <ResetPasswordPage />;
  if (!user) return <AuthPage />;
  return (
    <DataProvider>
      <AppData />
    </DataProvider>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <ConfirmProvider>
        <AuthProvider>
          <Gate />
          <PwaUpdate />
        </AuthProvider>
      </ConfirmProvider>
    </ToastProvider>
  );
}
