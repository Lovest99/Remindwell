import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  remindwellApi,
  type HandshakeResult,
} from '../packages/core/api-client/remindwell';
import type {
  Appointment,
  Branch,
  Patient,
  Provider,
  Service,
  Tenant,
} from '../packages/core/schemas/remindwell';
import {
  buildAssistantProposals,
  type AssistantProposal,
  type WorkspaceRole,
} from '../packages/core/assistant/engine';
import { addDays, getTodayISO } from '../packages/core/utils/format';
import { useToast } from '../packages/ui';

interface WorkspaceContextValue {
  loading: boolean;
  branch: Branch | null;
  tenants: Tenant[];
  activeTenantId: string;
  switchTenant: (tenantId: string) => Promise<void>;
  todayAppointments: Appointment[];
  tomorrowAppointments: Appointment[];
  allUpcomingAppointments: Appointment[];
  patients: Patient[];
  providers: Provider[];
  services: Service[];
  roleMode: WorkspaceRole;
  setRoleMode: (role: WorkspaceRole) => void;
  proposals: AssistantProposal[];
  activeProposalCount: number;
  approveProposal: (proposal: AssistantProposal, customMessage?: string) => Promise<void>;
  dismissProposal: (proposalId: string) => void;
  restoreProposal: (proposalId: string) => void;
  commandOpen: boolean;
  setCommandOpen: React.Dispatch<React.SetStateAction<boolean>>;
  assistantOpen: boolean;
  setAssistantOpen: React.Dispatch<React.SetStateAction<boolean>>;
  ambientLine: {
    tomorrowBooked: number;
    tomorrowUnconfirmed: number;
    backfillAvailable: number;
  };
  refreshWorkspace: () => Promise<void>;
  dataVersion: number;
  handshake: HandshakeResult | null;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [branch, setBranch] = useState<Branch | null>(null);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [activeTenantId, setActiveTenantId] = useState('');
  const [todayAppointments, setTodayAppointments] = useState<Appointment[]>([]);
  const [tomorrowAppointments, setTomorrowAppointments] = useState<Appointment[]>([]);
  const [allUpcomingAppointments, setAllUpcomingAppointments] = useState<Appointment[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [roleMode, setRoleMode] = useState<WorkspaceRole>('reception');
  const [approvedIds, setApprovedIds] = useState<Set<string>>(() => new Set());
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => new Set());
  const [commandOpen, setCommandOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [dataVersion, setDataVersion] = useState(0);
  const [handshake, setHandshake] = useState<HandshakeResult | null>(null);

  const refreshWorkspace = useCallback(async () => {
    const today = getTodayISO();
    const tomorrow = addDays(today, 1);
    const in14 = addDays(today, 14);
    try {
      const hs = await remindwellApi.handshake();
      setHandshake(hs);
      const [tenantCtx, todayData, tomorrowData, upcomingList] = await Promise.all([
        remindwellApi.getTenantContext(),
        remindwellApi.getTodayDashboard(today),
        remindwellApi.getTodayDashboard(tomorrow),
        remindwellApi.getAppointments({ startDate: today, endDate: in14 }),
      ]);
      setTenants(tenantCtx.tenants);
      setActiveTenantId(tenantCtx.activeTenant.id);
      setBranch(todayData.branch);
      setTodayAppointments(todayData.appointments);
      setTomorrowAppointments(tomorrowData.appointments);
      setAllUpcomingAppointments(upcomingList.appointments);
      setPatients(todayData.patients);
      setProviders(todayData.providers);
      setServices(todayData.services);
      setDataVersion((v) => v + 1);
    } catch {
      showToast('Could not refresh clinic schedule.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void refreshWorkspace();
  }, [refreshWorkspace]);

  const switchTenant = useCallback(
    async (tenantId: string) => {
      await remindwellApi.setActiveTenant(tenantId);
      setHandshake(remindwellApi.getHandshakeState());
      setApprovedIds(new Set());
      setDismissedIds(new Set());
      await refreshWorkspace();
      showToast('Switched active clinic branch.', 'info');
    },
    [refreshWorkspace, showToast]
  );

  const proposals = useMemo(
    () =>
      buildAssistantProposals({
        todayAppointments,
        tomorrowAppointments,
        patients,
        branchName: branch?.name ?? 'Clinic',
        approvedIds,
        dismissedIds,
      }),
    [todayAppointments, tomorrowAppointments, patients, branch, approvedIds, dismissedIds]
  );

  const activeProposalCount = useMemo(
    () => proposals.filter((p) => p.status === 'proposed').length,
    [proposals]
  );

  const ambientLine = useMemo(() => {
    const tomorrowBooked = tomorrowAppointments.filter(
      (a) => a.status !== 'cancelled' && a.status !== 'no_show'
    ).length;
    const tomorrowUnconfirmed = tomorrowAppointments.filter(
      (a) => a.status === 'booked'
    ).length;
    const backfillAvailable = [...todayAppointments, ...tomorrowAppointments].filter(
      (a) => a.status === 'cancelled' || a.status === 'no_show'
    ).length;
    return { tomorrowBooked, tomorrowUnconfirmed, backfillAvailable };
  }, [todayAppointments, tomorrowAppointments]);

  const restoreProposal = useCallback((proposalId: string) => {
    setApprovedIds((prev) => {
      const next = new Set(prev);
      next.delete(proposalId);
      return next;
    });
    setDismissedIds((prev) => {
      const next = new Set(prev);
      next.delete(proposalId);
      return next;
    });
  }, []);

  const dismissProposal = useCallback(
    (proposalId: string) => {
      setDismissedIds((prev) => new Set(prev).add(proposalId));
      showToast('Suggestion dismissed.', 'info', {
        onUndo: () => restoreProposal(proposalId),
      });
    },
    [restoreProposal, showToast]
  );

  const approveProposal = useCallback(
    async (proposal: AssistantProposal, _customMessage?: string) => {
      setApprovedIds((prev) => new Set(prev).add(proposal.id));
      try {
        if (proposal.kind === 'reminder' && proposal.appointmentIds?.length) {
          await Promise.all(
            proposal.appointmentIds.map((id) => remindwellApi.resendConfirmLink(id))
          );
          await refreshWorkspace();
          showToast(
            `Sent confirmation reminders to ${proposal.appointmentIds.length} patients.`,
            'success',
            {
              onUndo: () => restoreProposal(proposal.id),
              undoLabel: 'Re-open',
            }
          );
          return;
        }

        if (
          proposal.kind === 'backfill' &&
          proposal.sourceAppointmentId &&
          proposal.suggestedPatientId
        ) {
          const created = await remindwellApi.backfillSlot({
            sourceAppointmentId: proposal.sourceAppointmentId,
            patientId: proposal.suggestedPatientId,
          });
          await refreshWorkspace();
          showToast(
            `Backfilled slot with ${proposal.suggestedPatientName ?? 'waitlist patient'}.`,
            'success',
            {
              onUndo: async () => {
                await remindwellApi.updateAppointmentStatus(created.id, 'cancelled');
                restoreProposal(proposal.id);
                await refreshWorkspace();
              },
            }
          );
          return;
        }

        if (proposal.kind === 'deposit' && proposal.appointmentIds?.[0]) {
          await remindwellApi.resendConfirmLink(proposal.appointmentIds[0]);
          await refreshWorkspace();
          showToast('Deposit prompt sent via WhatsApp.', 'success', {
            onUndo: () => restoreProposal(proposal.id),
            undoLabel: 'Re-open',
          });
        }
      } catch {
        restoreProposal(proposal.id);
        showToast('Action could not be completed. Try again.', 'error');
      }
    },
    [refreshWorkspace, restoreProposal, showToast]
  );

  return (
    <WorkspaceContext.Provider
      value={{
        loading,
        branch,
        tenants,
        activeTenantId,
        switchTenant,
        todayAppointments,
        tomorrowAppointments,
        allUpcomingAppointments,
        patients,
        providers,
        services,
        roleMode,
        setRoleMode,
        proposals,
        activeProposalCount,
        approveProposal,
        dismissProposal,
        restoreProposal,
        commandOpen,
        setCommandOpen,
        assistantOpen,
        setAssistantOpen,
        ambientLine,
        refreshWorkspace,
        dataVersion,
        handshake,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used within WorkspaceProvider');
  }
  return ctx;
}
