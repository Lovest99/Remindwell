/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { BookingWizardProvider, ToastProvider } from './packages/ui';
import { DashboardShell } from './shells/DashboardShell';
import { BookingShell } from './shells/BookingShell';
import { PublicLinkShell } from './shells/PublicLinkShell';

const LandingPage = lazy(() =>
  import('./pages/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const SuperAdminPage = lazy(() =>
  import('./pages/superadmin/SuperAdminPage').then((m) => ({ default: m.SuperAdminPage }))
);
const TodayPage = lazy(() =>
  import('./pages/app/TodayPage').then((m) => ({ default: m.TodayPage }))
);
const AppointmentsPage = lazy(() =>
  import('./pages/app/AppointmentsPage').then((m) => ({ default: m.AppointmentsPage }))
);
const PatientsPage = lazy(() =>
  import('./pages/app/PatientsPage').then((m) => ({ default: m.PatientsPage }))
);
const PaymentsPage = lazy(() =>
  import('./pages/app/PaymentsPage').then((m) => ({ default: m.PaymentsPage }))
);
const ReportsPage = lazy(() =>
  import('./pages/app/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/app/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const ServicePickerPage = lazy(() =>
  import('./pages/book/ServicePickerPage').then((m) => ({ default: m.ServicePickerPage }))
);
const SlotPickerPage = lazy(() =>
  import('./pages/book/SlotPickerPage').then((m) => ({ default: m.SlotPickerPage }))
);
const BookingConfirmPage = lazy(() =>
  import('./pages/book/BookingConfirmPage').then((m) => ({ default: m.BookingConfirmPage }))
);
const BookingDonePage = lazy(() =>
  import('./pages/book/BookingDonePage').then((m) => ({ default: m.BookingDonePage }))
);
const PatientConfirmPage = lazy(() =>
  import('./pages/confirm/PatientConfirmPage').then((m) => ({ default: m.PatientConfirmPage }))
);

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView();
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname, hash]);
  return null;
}

function RouteFallback() {
  return (
    <div
      className="min-h-[40vh] w-full flex flex-col items-center justify-center gap-3 py-16 px-4"
      role="status"
      aria-live="polite"
      aria-label="Loading view"
    >
      <div className="h-7 w-7 rounded-full border-2 border-slate-200 border-t-teal-700 animate-spin" />
      <span className="text-xs font-medium text-slate-500">Loading Remindwell…</span>
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <ScrollToTop />
        <ToastProvider>
          <BookingWizardProvider>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                {/* Public Marketing Landing Page */}
                <Route path="/" element={<LandingPage />} />

                {/* Multi-Tenant Super Admin Console */}
                <Route path="/superadmin" element={<SuperAdminPage />} />

                {/* Clinic Tenant Dashboard Shell */}
                <Route path="/app" element={<DashboardShell />}>
                  <Route index element={<TodayPage />} />
                  <Route path="appointments" element={<AppointmentsPage />} />
                  <Route path="patients" element={<PatientsPage />} />
                  <Route path="payments" element={<PaymentsPage />} />
                  <Route path="reports" element={<ReportsPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                </Route>

                {/* Public Route 1: Online Booking Wizard Shell */}
                <Route path="/book/:branchSlug" element={<BookingShell />}>
                  <Route index element={<ServicePickerPage />} />
                  <Route path="confirm" element={<BookingConfirmPage />} />
                  <Route path="done" element={<BookingDonePage />} />
                  <Route path=":serviceSlug" element={<SlotPickerPage />} />
                </Route>

                {/* Public Route 2: Patient Confirmation Link Shell */}
                <Route path="/c/:token" element={<PublicLinkShell />}>
                  <Route index element={<PatientConfirmPage />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BookingWizardProvider>
        </ToastProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}
