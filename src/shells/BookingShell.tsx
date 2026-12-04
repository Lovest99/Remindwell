import React, { useEffect, useState } from 'react';
import { Outlet, useLocation, useParams } from 'react-router-dom';
import { MapPin, Phone } from 'lucide-react';
import { remindwellApi } from '../packages/core/api-client/remindwell';
import type { Branch } from '../packages/core/schemas/remindwell';

const BOOKING_STEPS = [
  { num: 1, label: 'Service' },
  { num: 2, label: 'Time' },
  { num: 3, label: 'Details' },
] as const;

export function BookingShell() {
  const { branchSlug } = useParams();
  const location = useLocation();
  const [branch, setBranch] = useState<Branch | null>(null);

  useEffect(() => {
    let active = true;
    remindwellApi
      .getBranch(branchSlug)
      .then((b) => {
        if (!active) return;
        setBranch(b);
        document.documentElement.style.setProperty('--brand-primary', b.brandColor);
      })
      .catch(() => {
        // handled inside child page
      });
    return () => {
      active = false;
    };
  }, [branchSlug]);

  const initials = branch
    ? branch.name
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0])
        .join('')
        .toUpperCase()
    : 'RW';

  const pathTail = location.pathname.replace(/^\/book\/[^/]+\/?/, '');
  const isDone = pathTail.startsWith('done');
  const currentStep = pathTail === '' ? 1 : pathTail.startsWith('confirm') ? 3 : 2;

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-slate-50 to-slate-100/70 text-slate-900 flex flex-col">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Clean brand header — no navigation links */}
      <header className="bg-white border-b border-slate-200/90">
        <div className="max-w-[600px] mx-auto px-4 sm:px-6 py-4 flex items-center gap-3.5">
          <div
            aria-hidden="true"
            className="h-11 w-11 rounded-2xl bg-gradient-to-br from-teal-700 via-teal-900 to-slate-900 text-white flex items-center justify-center text-sm font-bold tracking-tight shrink-0 shadow-xs"
          >
            {initials}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900 truncate">
              {branch?.name ?? 'Clinic Booking'}
            </p>
            {branch?.address && (
              <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5 truncate">
                <MapPin className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                <span className="truncate">{branch.address}</span>
              </p>
            )}
          </div>
        </div>

        {/* Accessible 3-step progress indicator (non-interactive, no nav) */}
        {!isDone && (
          <div
            className="max-w-[600px] mx-auto px-4 sm:px-6 pb-3"
            aria-label={`Booking progress: step ${currentStep} of 3`}
          >
            <ol className="flex items-center gap-2 text-[11px] text-slate-400 mb-1.5">
              {BOOKING_STEPS.map((step, idx) => (
                <React.Fragment key={step.num}>
                  {idx > 0 && <li aria-hidden="true">·</li>}
                  <li
                    aria-current={currentStep === step.num ? 'step' : undefined}
                    className={
                      step.num <= currentStep ? 'text-slate-900 font-semibold' : ''
                    }
                  >
                    {step.num}. {step.label}
                  </li>
                </React.Fragment>
              ))}
            </ol>
            <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
              {BOOKING_STEPS.map((step) => (
                <div
                  key={step.num}
                  className="h-1 rounded-full transition-colors duration-200"
                  style={{
                    backgroundColor:
                      step.num <= currentStep ? 'var(--brand-primary, #0f766e)' : '#e2e8f0',
                  }}
                />
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Centered 600px container */}
      <main id="main-content" className="flex-1 w-full max-w-[600px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div key={location.pathname} className="animate-page-in">
          <Outlet context={{ branch }} />
        </div>
      </main>

      {/* Quiet clinic contact footer */}
      {branch && (
        <footer className="max-w-[600px] w-full mx-auto px-4 sm:px-6 pb-8 pt-2 text-center">
          <p className="text-xs text-slate-400 inline-flex items-center justify-center gap-1.5 flex-wrap">
            <Phone className="h-3 w-3" aria-hidden="true" />
            <span>
              Need help? Call{' '}
              <a
                href={`tel:${branch.phone.replace(/\s+/g, '')}`}
                className="text-slate-600 hover:text-slate-900 underline-offset-2 hover:underline"
              >
                {branch.phone}
              </a>
            </span>
            <span aria-hidden="true">·</span>
            <span>Times in {branch.timezone}</span>
          </p>
        </footer>
      )}
    </div>
  );
}
