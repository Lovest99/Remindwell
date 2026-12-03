import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronRight, AlertCircle, Clock } from 'lucide-react';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import type { Branch, Service } from '../../packages/core/schemas/remindwell';
import { formatCurrency } from '../../packages/core/utils/format';
import { Button, Skeleton, useBookingWizard } from '../../packages/ui';

export function ServicePickerPage() {
  const { branchSlug = 'avondale-main' } = useParams();
  const navigate = useNavigate();
  const { updateDraft } = useBookingWizard();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [branch, setBranch] = useState<Branch | null>(null);
  const [services, setServices] = useState<Service[]>([]);

  const loadServices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await remindwellApi.getPublicBranchServices(branchSlug);
      setBranch(res.branch);
      setServices(res.services);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load clinic services.');
    } finally {
      setLoading(false);
    }
  }, [branchSlug]);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  const handleSelectService = (svc: Service) => {
    updateDraft({
      branchSlug: branch?.slug ?? branchSlug,
      branchName: branch?.name ?? '',
      branchAddress: branch?.address ?? '',
      serviceId: svc.id,
      serviceSlug: svc.slug,
      serviceName: svc.name,
      durationMinutes: svc.durationMinutes,
      priceCents: svc.priceCents,
      requireDeposit: svc.requireDeposit,
      depositAmountCents: svc.depositAmountCents,
      providerId: 'any',
      providerName: 'Any available provider',
      startTime: '',
      endTime: '',
    });
    navigate(`/book/${branch?.slug ?? branchSlug}/${svc.slug}`);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Book your visit</h1>
        <p className="text-sm text-slate-500 mt-1">
          Choose a service to view open appointment times.
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 space-y-3 text-center">
          <AlertCircle className="h-6 w-6 text-red-600 mx-auto" />
          <p className="text-sm font-medium text-red-900">{error}</p>
          <Button size="sm" variant="secondary" onClick={loadServices}>
            Try again
          </Button>
        </div>
      ) : services.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-2">
          <Clock className="h-6 w-6 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-900">
            No online services are currently open
          </p>
          <p className="text-xs text-slate-500">
            Please call {branch?.phone ?? 'the clinic'} directly to schedule your visit.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3" role="list" aria-label="Clinic services">
          {services.map((svc) => (
            <button
              key={svc.id}
              type="button"
              onClick={() => handleSelectService(svc)}
              className="group w-full text-left rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 hover:border-slate-400 hover:shadow-xs active:scale-[0.99] transition-all flex items-center justify-between gap-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            >
              <div className="min-w-0 space-y-1.5">
                <h2 className="text-base font-semibold text-slate-900 group-hover:text-teal-900 transition-colors">
                  {svc.name}
                </h2>
                {svc.description && (
                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {svc.description}
                  </p>
                )}
                <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap tabular-nums pt-0.5">
                  <span>{svc.durationMinutes} min</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {svc.providerIds.length}{' '}
                    {svc.providerIds.length === 1 ? 'provider' : 'providers'}
                  </span>
                  {svc.requireDeposit && svc.depositAmountCents > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-700 font-medium">
                        {formatCurrency(svc.depositAmountCents)} deposit
                      </span>
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                  {formatCurrency(svc.priceCents)}
                </span>
                <ChevronRight
                  className="h-5 w-5 text-slate-400 group-hover:text-slate-700 group-hover:translate-x-0.5 transition-all"
                  aria-hidden="true"
                />
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
