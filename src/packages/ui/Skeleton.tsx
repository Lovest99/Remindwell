import React from 'react';

export function SkeletonBlock({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded-[6px] bg-[#E4DDD0]/70 dark:bg-[#122B27] ${className}`}
    />
  );
}

export function TimelineSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div
      className="rounded-[12px] border border-[#E4DDD0] dark:border-[#1A3933] bg-[#FFFFFF] dark:bg-[#0C1E1B] divide-y divide-[#E4DDD0] dark:divide-[#15302B]"
      aria-label="Loading schedule"
      role="status"
    >
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4">
          <SkeletonBlock className="w-14 h-6 shrink-0" />
          <div className="flex-1 space-y-2">
            <SkeletonBlock className="w-44 h-4" />
            <SkeletonBlock className="w-60 h-3" />
          </div>
          <SkeletonBlock className="w-24 h-7 shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div
      className="rounded-[12px] border border-[#E4DDD0] dark:border-[#1A3933] bg-[#FFFFFF] dark:bg-[#0C1E1B] divide-y divide-[#E4DDD0] dark:divide-[#15302B]"
      aria-label="Loading records"
      role="status"
    >
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center justify-between gap-4 px-4 py-3.5">
          <SkeletonBlock className="w-40 h-4" />
          <SkeletonBlock className="w-28 h-4 hidden sm:block" />
          <SkeletonBlock className="w-24 h-4 hidden md:block" />
          <SkeletonBlock className="w-20 h-6" />
        </div>
      ))}
    </div>
  );
}

export function CardSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-3" aria-label="Loading options" role="status">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-[12px] border border-[#E4DDD0] dark:border-[#1A3933] bg-[#FFFFFF] dark:bg-[#0C1E1B] p-4 space-y-2.5"
        >
          <SkeletonBlock className="w-48 h-5" />
          <SkeletonBlock className="w-full h-3.5" />
          <SkeletonBlock className="w-28 h-4" />
        </div>
      ))}
    </div>
  );
}

export function ProposalSkeleton() {
  return (
    <div className="space-y-3" aria-label="Preparing suggestions" role="status">
      {Array.from({ length: 2 }).map((_, i) => (
        <div
          key={i}
          className="rounded-[10px] border border-[#1A3933] bg-[#091916] p-3.5 space-y-2.5"
        >
          <SkeletonBlock className="w-3/4 h-4" />
          <SkeletonBlock className="w-full h-3" />
          <div className="flex gap-2 pt-1">
            <SkeletonBlock className="w-20 h-8" />
            <SkeletonBlock className="w-16 h-8" />
          </div>
        </div>
      ))}
    </div>
  );
}
