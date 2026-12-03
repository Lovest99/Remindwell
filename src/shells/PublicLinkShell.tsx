import React from 'react';
import { Outlet } from 'react-router-dom';

export function PublicLinkShell() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <main className="flex-1 w-full max-w-[540px] mx-auto px-4 sm:px-6 py-6 sm:py-12">
        <Outlet />
      </main>
    </div>
  );
}
