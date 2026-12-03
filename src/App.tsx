/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { BookingWizardProvider, ToastProvider } from './packages/ui';
import { DashboardShell } from './shells/DashboardShell';
import { BookingShell } from './shells/BookingShell';
import { PublicLinkShell } from './shells/PublicLinkShell';
import { TodayPage } from './pages/app/TodayPage';
import { AppointmentsPage } from './pages/app/AppointmentsPage';
import { PatientsPage } from './pages/app/PatientsPage';
import { ReportsPage } from './pages/app/ReportsPage';
import { SettingsPage } from './pages/app/SettingsPage';
import { ServicePickerPage } from './pages/book/ServicePickerPage';
import { SlotPickerPage } from './pages/book/SlotPickerPage';
import { BookingConfirmPage } from './pages/book/BookingConfirmPage';
import { BookingDonePage } from './pages/book/BookingDonePage';
import { PatientConfirmPage } from './pages/confirm/PatientConfirmPage';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <BookingWizardProvider>
          <Routes>
            <Route path="/" element={<Navigate to="/app" replace />} />

            {/* Clinic Dashboard Shell */}
            <Route path="/app" element={<DashboardShell />}>
              <Route index element={<TodayPage />} />
              <Route path="appointments" element={<AppointmentsPage />} />
              <Route path="patients" element={<PatientsPage />} />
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

            <Route path="*" element={<Navigate to="/app" replace />} />
          </Routes>
        </BookingWizardProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
