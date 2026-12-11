import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import type { Branch, Service } from '../../packages/core/schemas/remindwell';
import { formatCurrency } from '../../packages/core/utils/format';
import { BookingWizard, CardSkeleton } from '../../packages/ui';
import { BookingShell } from '../../shells/BookingShell';
import { usePageMeta } from '../../packages/core/utils/seo';

export default function ServicePickerPage() {
  const { branchSlug = 'avondale-main' } = useParams();
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [branch, setBranch] = useState<Branch | null>(null);
  const [services, setServices] = useState<Service[]>([]);

  usePageMeta({
    title: branch ? `Book at ${branch.name} — Remindwell` : 'Book an appointment — Remindwell',
    description: 'Choose a clinic service and book an open 15-minute slot without creating an account.',
    canonicalPath: `/book/${branchSlug}`,
  });

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    remindwellApi
      .getPublicBranchServices(branchSlug)
      .then((res) => {
        if (!active) return;
        setBranch(res.branch);
        setServices(res.services);
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [branchSlug]);

  return (
    <BookingShell branch={branch} notFound={notFound}>
      <BookingWizard step={1} />

      <div className="mb-5">
        <h1 className="font-display text-[28px] sm:text-[34px] font-semibold leading-tight text-[#0B1F1C]">
          Choose a service
        </h1>
        <p className="mt-1.5 text-[15px] text-[#465B56]">
          Select what you are coming in for. You will pick a time next.
        </p>
      </div>

      {loading ? (
        <CardSkeleton count={4} />
      ) : services.length === 0 ? (
        <div className="rounded-[12px] border border-[#E4DDD0] bg-[#FFFFFF] p-6 text-center text-[15px] text-[#465B56]">
          No services are open for online booking right now. Please call {branch?.phone}.
        </div>
      ) : (
        <ul className="rounded-[14px] border border-[#E4DDD0] bg-[#FFFFFF] divide-y divide-[#E4DDD0] overflow-hidden rw-elev">
          {services.map((svc) => (
            <li key={svc.id}>
              <Link
                to={`/book/${branchSlug}/${svc.slug}`}
                className="rw-press group block p-4 sm:p-5 hover:bg-[#FAF7F2] transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-[16px] font-semibold text-[#0B1F1C] group-hover:text-[#0F766E] transition-colors">
                      {svc.name}
                    </h2>
                    {svc.description && (
                      <p className="text-[14px] text-[#465B56] mt-1 leading-relaxed">
                        {svc.description}
                      </p>
                    )}
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono tabular-nums text-[12px] text-[#5A6C68]">
                      <span>{svc.durationMinutes} min</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#0B1F1C] font-semibold">
                        {formatCurrency(svc.priceCents, svc.currency)}
                      </span>
                      {svc.requireDeposit && svc.depositAmountCents > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#0F766E] font-medium">
                            {formatCurrency(svc.depositAmountCents)} deposit
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <ChevronRight
                    className="w-5 h-5 text-[#788A86] group-hover:text-[#0F766E] group-hover:translate-x-0.5 transition-all shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </BookingShell>
  );
}
