import React, { useEffect, useState } from 'react';
import { Outlet, useLocation, useParams } from 'react-router-dom';
import { MapPin, Phone } from 'lucide-react';
import { remindwellApi } from '../packages/core/api-client/remindwell';
import type { Branch } from '../packages/core/schemas/remindwell';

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
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Clean brand header — no navigation links */}
      <header className="bg-white border-b border-slate-200/90">
        <div className="max-w-[600px] mx-auto px-4 sm:px-6 py-4 flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-2xl bg-slate-900 text-white flex items-center justify-center text-sm font-bold tracking-tight shrink-0">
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

        {/* Quiet 3-step progress indicator (non-interactive, no nav) */}
        {!isDone && (
          <div className="max-w-[600px] mx-auto px-4 sm:px-6 pb-3">
            <div className="flex items-center gap-2 text-[11px] text-slate-400 mb-1.5">
              <span className={currentStep >= 1 ? 'text-slate-800 font-semibold' : ''}>
                1. Service
              </span>
              <span aria-hidden="true">·</span>
              <span className={currentStep >= 2 ? 'text-slate-800 font-semibold' : ''}>
                2. Time
              </span>
              <span aria-hidden="true">·</span>
              <span className={currentStep >= 3 ? 'text-slate-800 font-semibold' : ''}>
                3. Details
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
              {[1, 2, 3].map((step) => (
                <div
                  key={step}
                  className={`h-1 rounded-full transition-colors ${
                    step <= currentStep ? 'bg-slate-900' : 'bg-slate-200'
                  }`}
                />
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Centered 600px container */}
      <main className="flex-1 w-full max-w-[600px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <Outlet context={{ branch }} />
      </main>

      {/* Quiet clinic contact footer */}
      {branch && (
        <footer className="max-w-[600px] w-full mx-auto px-4 sm:px-6 pb-8 pt-2 text-center">
          <p className="text-xs text-slate-400 inline-flex items-center justify-center gap-1.5 flex-wrap">
            <Phone className="h-3 w-3" aria-hidden="true" />
            <span>Need help? Call {branch.phone}</span>
            <span aria-hidden="true">·</span>
            <span>Times in {branch.timezone}</span>
          </p>
        </footer>
      )}
    </div>
  );
}
