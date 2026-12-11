import React, { Suspense, lazy, useEffect } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { ToastProvider } from './packages/ui/Toast';

// Surface 1 — Marketing & Trust (lazy-loaded chunks)
const LandingPage = lazy(() => import('./pages/LandingPage'));
const DemoPage = lazy(() => import('./pages/DemoPage'));
const PrivacyPage = lazy(() =>
  import('./pages/LegalTrustPages').then((m) => ({ default: m.PrivacyPage }))
);
const TermsPage = lazy(() =>
  import('./pages/LegalTrustPages').then((m) => ({ default: m.TermsPage }))
);
const SecurityPage = lazy(() =>
  import('./pages/LegalTrustPages').then((m) => ({ default: m.SecurityPage }))
);
const StatusPage = lazy(() =>
  import('./pages/LegalTrustPages').then((m) => ({ default: m.StatusPage }))
);

// Surface 2 — Clinic Workspace (dark-first shell + 5 screens)
const WorkspaceShell = lazy(() =>
  import('./shells/WorkspaceShell').then((m) => ({ default: m.WorkspaceShell }))
);
const TodayPage = lazy(() => import('./pages/app/TodayPage'));
const AppointmentsPage = lazy(() => import('./pages/app/AppointmentsPage'));
const PatientsPage = lazy(() => import('./pages/app/PatientsPage'));
const ReportsPage = lazy(() => import('./pages/app/ReportsPage'));
const SettingsPage = lazy(() => import('./pages/app/SettingsPage'));

// Surface 3 — Patient Portal (light-first, <40KB JS per route)
const ServicePickerPage = lazy(() => import('./pages/book/ServicePickerPage'));
const SlotPickerPage = lazy(() => import('./pages/book/SlotPickerPage'));
const BookingConfirmPage = lazy(() => import('./pages/book/BookingConfirmPage'));
const BookingDonePage = lazy(() => import('./pages/book/BookingDonePage'));
const PatientConfirmPage = lazy(() => import('./pages/confirm/PatientConfirmPage'));
const PatientConfirmDonePage = lazy(
  () => import('./pages/confirm/PatientConfirmDonePage')
);

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function RouteFallback() {
  return (
    <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
      <div className="w-40 h-2 rounded-full bg-[#E5E0D5] animate-pulse" aria-label="Loading" />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <BrowserRouter>
          <ScrollToTop />
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              {/* Surface 1 — Marketing & Trust */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/demo" element={<DemoPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/terms" element={<TermsPage />} />
              <Route path="/security" element={<SecurityPage />} />
              <Route path="/status" element={<StatusPage />} />

              {/* Surface 2 — Clinic Workspace */}
              <Route path="/app" element={<WorkspaceShell />}>
                <Route index element={<TodayPage />} />
                <Route path="appointments" element={<AppointmentsPage />} />
                <Route path="patients" element={<PatientsPage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>

              {/* Surface 3 — Patient Portal */}
              <Route path="/book" element={<Navigate to="/book/avondale-main" replace />} />
              <Route path="/book/:branchSlug" element={<ServicePickerPage />} />
              <Route path="/book/:branchSlug/confirm" element={<BookingConfirmPage />} />
              <Route path="/book/:branchSlug/done" element={<BookingDonePage />} />
              <Route path="/book/:branchSlug/:serviceSlug" element={<SlotPickerPage />} />

              <Route path="/c/:token" element={<PatientConfirmPage />} />
              <Route path="/c/:token/done" element={<PatientConfirmDonePage />} />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </ToastProvider>
    </MotionConfig>
  );
}
