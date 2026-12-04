import React from 'react';
import { Outlet } from 'react-router-dom';

export function PublicLinkShell() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-slate-50 to-slate-100/70 text-slate-900 flex flex-col">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <main
        id="main-content"
        className="flex-1 w-full max-w-[540px] mx-auto px-4 sm:px-6 py-6 sm:py-12 animate-page-in"
      >
        <Outlet />
      </main>
    </div>
  );
}
