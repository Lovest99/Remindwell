import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Copy,
  Check,
  ExternalLink,
  Plus,
  Trash2,
  Edit3,
  ArrowUp,
  ArrowDown,
  Calendar,
  Mail,
  Building2,
  BriefcaseMedical,
  Stethoscope,
  Clock,
  CalendarOff,
  BellRing,
  Users,
  Wallet,
} from 'lucide-react';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import {
  BranchSchema,
  type Branch,
  type CalendarConnection,
  type DayKey,
  type DischubConfig,
  type DischubPaymentMethod,
  type Provider,
  type ProviderAvailability,
  type ReminderChannel,
  type ReminderStep,
  type Service,
  type TeamMember,
  type TimeOff,
} from '../../packages/core/schemas/remindwell';
import { formatCurrency, formatShortDate } from '../../packages/core/utils/format';
import {
  ALL_DISCHUB_METHOD_IDS,
  Button,
  DISCHUB_METHODS,
  DischubLogo,
  PaymentMethodLogo,
  SelectInput,
  Skeleton,
  TextareaInput,
  TextInput,
  ToggleSwitch,
  useToast,
} from '../../packages/ui';

type SettingsTab =
  | 'branch'
  | 'services'
  | 'providers'
  | 'availability'
  | 'timeoff'
  | 'reminders'
  | 'payments'
  | 'team'
  | 'calendar';

const TABS: Array<{ key: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'branch', label: 'Branch', icon: Building2 },
  { key: 'services', label: 'Services', icon: BriefcaseMedical },
  { key: 'providers', label: 'Providers', icon: Stethoscope },
  { key: 'availability', label: 'Hours', icon: Clock },
  { key: 'timeoff', label: 'Time off', icon: CalendarOff },
  { key: 'reminders', label: 'Reminders', icon: BellRing },
  { key: 'payments', label: 'Dischub', icon: Wallet },
  { key: 'team', label: 'Team', icon: Users },
  { key: 'calendar', label: 'Calendar', icon: Calendar },
];

const DAYS: Array<{ key: DayKey; label: string }> = [
  { key: 'mon', label: 'Monday' },
  { key: 'tue', label: 'Tuesday' },
  { key: 'wed', label: 'Wednesday' },
  { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' },
  { key: 'sat', label: 'Saturday' },
  { key: 'sun', label: 'Sunday' },
];

const CHANNEL_LABELS: Record<ReminderChannel, string> = {
  whatsapp: 'WhatsApp',
  sms: 'SMS',
  email: 'Email',
};

const TEMPLATE_VARS = [
  '{patient_name}',
  '{service}',
  '{provider}',
  '{date}',
  '{time}',
  '{confirm_url}',
];

function renderPreviewMessage(template: string): string {
  return template
    .replaceAll('{patient_name}', 'Chipo Marufu')
    .replaceAll('{service}', 'Dental Checkup & Clean')
    .replaceAll('{provider}', 'Dr. Rumbidzai Chikwanda')
    .replaceAll('{date}', 'Thu, Dec 3')
    .replaceAll('{time}', '09:30')
    .replaceAll('{confirm_url}', 'https://remindwell.app/c/tok_8402')
    .replaceAll('{booking_url}', 'https://remindwell.app/book/avondale-main');
}

export function SettingsPage() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<SettingsTab>('branch');
  const [loading, setLoading] = useState(true);

  const [branch, setBranch] = useState<Branch | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [availability, setAvailability] = useState<ProviderAvailability[]>([]);
  const [timeOff, setTimeOff] = useState<TimeOff[]>([]);
  const [reminders, setReminders] = useState<ReminderStep[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [calendarConn, setCalendarConn] = useState<CalendarConnection | null>(null);
  const [dischubDraft, setDischubDraft] = useState<DischubConfig | null>(null);
  const [savingDischub, setSavingDischub] = useState(false);

  // Branch form
  const [branchDraft, setBranchDraft] = useState<Branch | null>(null);
  const [branchErrors, setBranchErrors] = useState<Record<string, string>>({});
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Service inline create/edit
  const [editingServiceId, setEditingServiceId] = useState<string | 'new' | null>(null);
  const [serviceForm, setServiceForm] = useState({
    name: '',
    description: '',
    durationMinutes: 30,
    priceDollars: '45',
    providerIds: [] as string[],
    requireDeposit: false,
    depositDollars: '15',
  });
  const [serviceError, setServiceError] = useState('');

  // Provider inline create/edit
  const [editingProviderId, setEditingProviderId] = useState<string | 'new' | null>(null);
  const [providerForm, setProviderForm] = useState({
    name: '',
    role: '',
    email: '',
    active: true,
  });
  const [providerError, setProviderError] = useState('');

  // Availability selected provider
  const [availProviderId, setAvailProviderId] = useState<string>('');

  // Time off form
  const [timeOffForm, setTimeOffForm] = useState({
    providerId: '',
    startDate: '',
    endDate: '',
    reason: '',
  });
  const [timeOffError, setTimeOffError] = useState('');

  // Reminders channel editor selection per step
  const [activeTemplateChannel, setActiveTemplateChannel] = useState<
    Record<string, ReminderChannel>
  >({
    '24h': 'whatsapp',
    '2h': 'whatsapp',
    followup: 'email',
  });

  // Team invite form
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<TeamMember['role']>('reception');
  const [inviteError, setInviteError] = useState('');

  // Calendar OAuth loading
  const [connectingCal, setConnectingCal] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await remindwellApi.getSettings();
      setBranch(res.branch);
      setBranchDraft(res.branch);
      setServices(res.services);
      setProviders(res.providers);
      setAvailability(res.availability);
      setTimeOff(res.timeOff);
      setReminders(res.reminderSequences);
      setTeam(res.team);
      setCalendarConn(res.calendarConnection);
      setDischubDraft(res.dischubConfig);
      setAvailProviderId((prev) => prev || res.providers[0]?.id || '');
      setTimeOffForm((prev) => ({
        ...prev,
        providerId: prev.providerId || res.providers[0]?.id || '',
      }));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSaveBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branchDraft) return;
    const parsed = BranchSchema.safeParse(branchDraft);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        errs[String(issue.path[0])] = issue.message;
      }
      setBranchErrors(errs);
      return;
    }
    setBranchErrors({});
    const saved = await remindwellApi.updateBranch(parsed.data);
    setBranch(saved);
    setBranchDraft(saved);
    document.documentElement.style.setProperty('--brand-primary', saved.brandColor);
    showToast('Branch settings saved', 'success');
  };

  const publicUrl = `${window.location.origin}/book/${branchDraft?.slug ?? 'avondale-main'}`;

  const handleCopyPublicUrl = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedUrl(true);
      showToast('Public booking URL copied', 'success');
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      showToast('Unable to copy URL', 'error');
    }
  };

  const startNewService = () => {
    setEditingServiceId('new');
    setServiceForm({
      name: '',
      description: '',
      durationMinutes: 30,
      priceDollars: '45',
      providerIds: providers[0] ? [providers[0].id] : [],
      requireDeposit: false,
      depositDollars: '15',
    });
    setServiceError('');
  };

  const startEditService = (svc: Service) => {
    setEditingServiceId(svc.id);
    setServiceForm({
      name: svc.name,
      description: svc.description,
      durationMinutes: svc.durationMinutes,
      priceDollars: String(svc.priceCents / 100),
      providerIds: svc.providerIds,
      requireDeposit: svc.requireDeposit,
      depositDollars: String((svc.depositAmountCents || 0) / 100),
    });
    setServiceError('');
  };

  const toggleServiceProvider = (pid: string) => {
    setServiceForm((prev) => ({
      ...prev,
      providerIds: prev.providerIds.includes(pid)
        ? prev.providerIds.filter((id) => id !== pid)
        : [...prev.providerIds, pid],
    }));
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (serviceForm.name.trim().length < 2) {
      setServiceError('Service name is required.');
      return;
    }
    if (serviceForm.providerIds.length === 0) {
      setServiceError('Select at least one provider.');
      return;
    }
    const priceCents = Math.max(0, Math.round(Number(serviceForm.priceDollars) * 100));
    const depositAmountCents = serviceForm.requireDeposit
      ? Math.max(0, Math.round(Number(serviceForm.depositDollars) * 100))
      : 0;
    if (serviceForm.requireDeposit && depositAmountCents <= 0) {
      setServiceError('Enter a deposit amount greater than $0.');
      return;
    }

    setServiceError('');
    const saved = await remindwellApi.saveService({
      id: editingServiceId === 'new' ? undefined : editingServiceId ?? undefined,
      name: serviceForm.name.trim(),
      description: serviceForm.description.trim(),
      durationMinutes: Number(serviceForm.durationMinutes),
      priceCents,
      currency: 'USD',
      providerIds: serviceForm.providerIds,
      requireDeposit: serviceForm.requireDeposit,
      depositAmountCents,
      active: true,
    });

    setServices((prev) => {
      const exists = prev.some((s) => s.id === saved.id);
      return exists ? prev.map((s) => (s.id === saved.id ? saved : s)) : [...prev, saved];
    });
    setEditingServiceId(null);
    showToast('Service saved', 'success');
  };

  const handleDeleteService = async (id: string) => {
    await remindwellApi.deleteService(id);
    setServices((prev) => prev.filter((s) => s.id !== id));
    showToast('Service removed', 'info');
  };

  const startNewProvider = () => {
    setEditingProviderId('new');
    setProviderForm({ name: '', role: '', email: '', active: true });
    setProviderError('');
  };

  const startEditProvider = (p: Provider) => {
    setEditingProviderId(p.id);
    setProviderForm({ name: p.name, role: p.role, email: p.email, active: p.active });
    setProviderError('');
  };

  const handleSaveProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (providerForm.name.trim().length < 2 || providerForm.role.trim().length < 2) {
      setProviderError('Provider name and specialty/role are required.');
      return;
    }
    if (!providerForm.email.includes('@')) {
      setProviderError('Please enter a valid email address.');
      return;
    }
    setProviderError('');
    const saved = await remindwellApi.saveProvider({
      id: editingProviderId === 'new' ? undefined : editingProviderId ?? undefined,
      name: providerForm.name.trim(),
      role: providerForm.role.trim(),
      email: providerForm.email.trim(),
      active: providerForm.active,
    });
    setProviders((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      return exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [...prev, saved];
    });
    setEditingProviderId(null);
    showToast('Provider saved', 'success');
    loadSettings();
  };

  const currentAvail = availability.find((a) => a.providerId === availProviderId);

  const updateDayRange = (
    dayKey: DayKey,
    index: number,
    field: 'start' | 'end',
    value: string
  ) => {
    setAvailability((prev) =>
      prev.map((a) => {
        if (a.providerId !== availProviderId) return a;
        const ranges = [...(a.weekly[dayKey] ?? [])];
        ranges[index] = { ...ranges[index], [field]: value };
        return { ...a, weekly: { ...a.weekly, [dayKey]: ranges } };
      })
    );
  };

  const addDayRange = (dayKey: DayKey) => {
    setAvailability((prev) =>
      prev.map((a) => {
        if (a.providerId !== availProviderId) return a;
        const ranges = [...(a.weekly[dayKey] ?? []), { start: '09:00', end: '17:00' }];
        return { ...a, weekly: { ...a.weekly, [dayKey]: ranges } };
      })
    );
  };

  const removeDayRange = (dayKey: DayKey, index: number) => {
    setAvailability((prev) =>
      prev.map((a) => {
        if (a.providerId !== availProviderId) return a;
        const ranges = (a.weekly[dayKey] ?? []).filter((_, idx) => idx !== index);
        return { ...a, weekly: { ...a.weekly, [dayKey]: ranges } };
      })
    );
  };

  const copyMondayToWeekdays = () => {
    if (!currentAvail) return;
    const mondayRanges = currentAvail.weekly.mon.map((r) => ({ ...r }));
    setAvailability((prev) =>
      prev.map((a) => {
        if (a.providerId !== availProviderId) return a;
        return {
          ...a,
          weekly: {
            ...a.weekly,
            tue: mondayRanges.map((r) => ({ ...r })),
            wed: mondayRanges.map((r) => ({ ...r })),
            thu: mondayRanges.map((r) => ({ ...r })),
            fri: mondayRanges.map((r) => ({ ...r })),
          },
        };
      })
    );
    showToast('Copied Monday hours to Tue–Fri — click Save weekly hours to apply', 'info');
  };

  const handleSaveAvailability = async () => {
    if (!currentAvail) return;
    await remindwellApi.saveAvailability(currentAvail);
    showToast('Weekly availability saved', 'success');
  };

  const handleAddTimeOff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!timeOffForm.providerId || !timeOffForm.startDate || !timeOffForm.endDate) {
      setTimeOffError('Provider, start date, and end date are required.');
      return;
    }
    if (timeOffForm.endDate < timeOffForm.startDate) {
      setTimeOffError('End date must be on or after start date.');
      return;
    }
    if (timeOffForm.reason.trim().length < 2) {
      setTimeOffError('Please provide a brief reason.');
      return;
    }
    setTimeOffError('');
    const created = await remindwellApi.addTimeOff({
      providerId: timeOffForm.providerId,
      startDate: timeOffForm.startDate,
      endDate: timeOffForm.endDate,
      reason: timeOffForm.reason.trim(),
    });
    setTimeOff((prev) => [...prev, created]);
    setTimeOffForm((prev) => ({ ...prev, startDate: '', endDate: '', reason: '' }));
    showToast('Time off added', 'success');
  };

  const handleDeleteTimeOff = async (id: string) => {
    await remindwellApi.deleteTimeOff(id);
    setTimeOff((prev) => prev.filter((t) => t.id !== id));
    showToast('Time off removed', 'info');
  };

  const updateReminderStep = async (updated: ReminderStep) => {
    setReminders((prev) => prev.map((s) => (s.key === updated.key ? updated : s)));
    await remindwellApi.saveReminderStep(updated);
    showToast(`${updated.label} reminder updated`, 'success');
  };

  const moveChannel = (step: ReminderStep, idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= step.channelOrder.length) return;
    const nextOrder = [...step.channelOrder];
    [nextOrder[idx], nextOrder[target]] = [nextOrder[target], nextOrder[idx]];
    updateReminderStep({ ...step, channelOrder: nextOrder });
  };

  const insertVariable = (stepKey: ReminderStep['key'], channel: ReminderChannel, token: string) => {
    setReminders((prev) =>
      prev.map((s) =>
        s.key === stepKey
          ? {
              ...s,
              templates: {
                ...s.templates,
                [channel]: `${s.templates[channel]}${s.templates[channel].endsWith(' ') ? '' : ' '}${token}`,
              },
            }
          : s
      )
    );
  };

  const handleInviteTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || !inviteEmail.includes('@')) {
      setInviteError('Please enter a valid work email.');
      return;
    }
    setInviteError('');
    const created = await remindwellApi.inviteTeamMember(inviteEmail.trim(), inviteRole);
    setTeam((prev) => [...prev, created]);
    setInviteEmail('');
    showToast(`Invite sent to ${created.email}`, 'success');
  };

  const handleRemoveTeam = async (id: string) => {
    await remindwellApi.removeTeamMember(id);
    setTeam((prev) => prev.filter((t) => t.id !== id));
    showToast('Team member removed', 'info');
  };

  const handleConnectGoogleCal = async () => {
    setConnectingCal(true);
    try {
      const conn = await remindwellApi.connectGoogleCalendar();
      setCalendarConn(conn);
      showToast('Google Calendar connected', 'success');
    } finally {
      setConnectingCal(false);
    }
  };

  const handleDisconnectGoogleCal = async () => {
    const conn = await remindwellApi.disconnectGoogleCalendar();
    setCalendarConn(conn);
    showToast('Google Calendar disconnected', 'info');
  };

  const toggleDischubMethod = (methodId: DischubPaymentMethod) => {
    if (!dischubDraft) return;
    const exists = dischubDraft.enabledMethods.includes(methodId);
    if (exists && dischubDraft.enabledMethods.length <= 1) {
      showToast('Keep at least one local payment method active', 'info');
      return;
    }
    const next = exists
      ? dischubDraft.enabledMethods.filter((m) => m !== methodId)
      : [...dischubDraft.enabledMethods, methodId];
    setDischubDraft({ ...dischubDraft, enabledMethods: next });
  };

  const handleSaveDischub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dischubDraft) return;
    setSavingDischub(true);
    try {
      const saved = await remindwellApi.saveDischubConfig(dischubDraft);
      setDischubDraft(saved);
      showToast('Dischub gateway configuration saved', 'success');
    } catch {
      showToast('Unable to save Dischub settings', 'error');
    } finally {
      setSavingDischub(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-12 w-full rounded-xl" />
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900">
          Settings
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Configure branch details, services, provider hours, reminders, team, and calendar sync
        </p>
      </div>

      {/* Mobile / Tablet Zero-Scroll 3x3 Tab Grid */}
      <div
        className="lg:hidden grid grid-cols-3 gap-1.5"
        role="tablist"
        aria-label="Settings sections"
      >
        {TABS.map(({ key, label, icon: Icon }) => {
          const isActive = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(key)}
              className={`min-h-[44px] px-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-slate-900 to-teal-950 text-white shadow-xs'
                  : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {/* Desktop 2-column Settings Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[224px_1fr] gap-6 items-start">
        <nav
          aria-label="Settings sections"
          className="hidden lg:flex flex-col gap-1 sticky top-6 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs"
        >
          {TABS.map(({ key, label, icon: Icon }) => {
            const isActive = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`flex items-center gap-2.5 px-3 min-h-[40px] rounded-xl text-sm transition-all text-left cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-teal-50 to-emerald-50/50 text-teal-950 font-semibold border border-teal-200/70'
                    : 'text-slate-600 font-medium hover:bg-slate-50 hover:text-slate-900 border border-transparent'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${isActive ? 'text-teal-700' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="min-w-0">
          {/* 1. BRANCH */}
          {activeTab === 'branch' && branchDraft && (
            <form
              onSubmit={handleSaveBranch}
              className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5 max-w-2xl shadow-xs"
            >
              <div>
                <h2 className="text-base font-semibold text-slate-900">Branch details</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Displayed on your public booking page and patient reminders.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TextInput
                  label="Branch name"
                  required
                  value={branchDraft.name}
                  onChange={(e) => setBranchDraft({ ...branchDraft, name: e.target.value })}
                  error={branchErrors.name}
                />
                <TextInput
                  label="URL slug"
                  required
                  value={branchDraft.slug}
                  onChange={(e) => setBranchDraft({ ...branchDraft, slug: e.target.value })}
                  error={branchErrors.slug}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <SelectInput
                  label="Timezone"
                  value={branchDraft.timezone}
                  onChange={(e) => setBranchDraft({ ...branchDraft, timezone: e.target.value })}
                >
                  <option value="Africa/Harare">Africa/Harare (CAT, UTC+2)</option>
                  <option value="Africa/Johannesburg">Africa/Johannesburg (SAST, UTC+2)</option>
                  <option value="Africa/Nairobi">Africa/Nairobi (EAT, UTC+3)</option>
                  <option value="Europe/London">Europe/London (GMT/BST)</option>
                  <option value="America/New_York">America/New_York (EST/EDT)</option>
                </SelectInput>
                <div className="space-y-1.5">
                  <label htmlFor="brand-color" className="block text-sm font-medium text-slate-700">
                    Org brand color (public CTAs)
                  </label>
                  <div className="flex items-center gap-2.5">
                    <input
                      id="brand-color"
                      type="color"
                      value={branchDraft.brandColor}
                      onChange={(e) =>
                        setBranchDraft({ ...branchDraft, brandColor: e.target.value })
                      }
                      className="h-[44px] w-14 rounded-lg border border-slate-200 p-1 bg-white cursor-pointer"
                    />
                    <span className="font-mono text-xs text-slate-600">
                      {branchDraft.brandColor}
                    </span>
                  </div>
                </div>
              </div>

              <TextInput
                label="Street address"
                required
                value={branchDraft.address}
                onChange={(e) => setBranchDraft({ ...branchDraft, address: e.target.value })}
                error={branchErrors.address}
              />

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                <p className="text-xs font-medium text-slate-600">Public booking URL</p>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <code className="flex-1 text-xs font-mono text-slate-800 bg-white border border-slate-200 rounded-lg px-3 py-2.5 truncate">
                    {publicUrl}
                  </code>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button size="sm" variant="secondary" onClick={handleCopyPublicUrl}>
                      {copiedUrl ? (
                        <Check className="h-3.5 w-3.5 text-emerald-700" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedUrl ? 'Copied' : 'Copy'}
                    </Button>
                    <Link to={`/book/${branchDraft.slug}`}>
                      <Button size="sm" variant="ghost">
                        Preview
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button type="submit" variant="primary">
                  Save branch settings
                </Button>
              </div>
            </form>
          )}

          {/* 2. SERVICES */}
          {activeTab === 'services' && (
            <div className="space-y-4 max-w-3xl">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Services</h2>
                  <p className="text-xs text-slate-500">
                    Manage visit types, pricing, assigned providers, and Dischub deposits.
                  </p>
                </div>
                {editingServiceId !== 'new' && (
                  <Button size="sm" variant="primary" onClick={startNewService}>
                    <Plus className="h-4 w-4" />
                    Add service
                  </Button>
                )}
              </div>

              {editingServiceId && (
                <form
                  onSubmit={handleSaveService}
                  className="rounded-2xl border border-slate-300 bg-white p-5 space-y-4 shadow-xs"
                >
                  <h3 className="text-sm font-semibold text-slate-900">
                    {editingServiceId === 'new' ? 'New service' : 'Edit service'}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <TextInput
                        label="Service name"
                        required
                        value={serviceForm.name}
                        onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })}
                        placeholder="e.g. Dental Checkup & Clean"
                      />
                    </div>
                    <SelectInput
                      label="Duration"
                      value={String(serviceForm.durationMinutes)}
                      onChange={(e) =>
                        setServiceForm({ ...serviceForm, durationMinutes: Number(e.target.value) })
                      }
                    >
                      {[15, 30, 45, 60, 90].map((m) => (
                        <option key={m} value={m}>
                          {m} minutes
                        </option>
                      ))}
                    </SelectInput>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <TextInput
                      label="Price (USD)"
                      type="number"
                      min="0"
                      step="1"
                      value={serviceForm.priceDollars}
                      onChange={(e) =>
                        setServiceForm({ ...serviceForm, priceDollars: e.target.value })
                      }
                    />
                    <TextInput
                      label="Short description"
                      value={serviceForm.description}
                      onChange={(e) =>
                        setServiceForm({ ...serviceForm, description: e.target.value })
                      }
                      placeholder="Optional summary shown to patients"
                    />
                  </div>

                  <div className="space-y-2">
                    <p className="text-sm font-medium text-slate-700">Assigned providers</p>
                    <div className="flex flex-wrap gap-2">
                      {providers.map((p) => {
                        const checked = serviceForm.providerIds.includes(p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => toggleServiceProvider(p.id)}
                            className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                              checked
                                ? 'bg-slate-900 text-white border-slate-900'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            {p.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-2 border-t border-slate-100">
                    <ToggleSwitch
                      checked={serviceForm.requireDeposit}
                      onChange={(val) => setServiceForm({ ...serviceForm, requireDeposit: val })}
                      label="Require deposit"
                      description="Collect upfront via Dischub local payment methods during online booking"
                    />
                    {serviceForm.requireDeposit && (
                      <div className="w-full sm:w-40">
                        <TextInput
                          label="Deposit (USD)"
                          type="number"
                          min="1"
                          step="1"
                          value={serviceForm.depositDollars}
                          onChange={(e) =>
                            setServiceForm({ ...serviceForm, depositDollars: e.target.value })
                          }
                        />
                      </div>
                    )}
                  </div>

                  {serviceError && (
                    <p role="alert" className="text-xs text-red-600">
                      {serviceError}
                    </p>
                  )}

                  <div className="flex justify-end gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setEditingServiceId(null)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" variant="primary" size="sm">
                      Save service
                    </Button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-slate-200 border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-xs">
                {services.map((svc) => (
                  <div
                    key={svc.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">{svc.name}</p>
                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 flex-wrap tabular-nums">
                        <span>{svc.durationMinutes} min</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-slate-800 font-semibold">
                          {formatCurrency(svc.priceCents)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {svc.providerIds.length}{' '}
                          {svc.providerIds.length === 1 ? 'provider' : 'providers'}
                        </span>
                        {svc.requireDeposit && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-teal-800 font-medium">
                              {formatCurrency(svc.depositAmountCents)} deposit
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button size="sm" variant="secondary" onClick={() => startEditService(svc)}>
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteService(svc.id)}
                        aria-label={`Delete ${svc.name}`}
                        className="text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. PROVIDERS */}
          {activeTab === 'providers' && (
            <div className="space-y-4 max-w-3xl">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Providers</h2>
                  <p className="text-xs text-slate-500">
                    Clinicians available for scheduling and online booking.
                  </p>
                </div>
                {editingProviderId !== 'new' && (
                  <Button size="sm" variant="primary" onClick={startNewProvider}>
                    <Plus className="h-4 w-4" />
                    Add provider
                  </Button>
                )}
              </div>

              {editingProviderId && (
                <form
                  onSubmit={handleSaveProvider}
                  className="rounded-2xl border border-slate-300 bg-white p-5 space-y-4 shadow-xs"
                >
                  <h3 className="text-sm font-semibold text-slate-900">
                    {editingProviderId === 'new' ? 'New provider' : 'Edit provider'}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <TextInput
                      label="Full name"
                      required
                      value={providerForm.name}
                      onChange={(e) => setProviderForm({ ...providerForm, name: e.target.value })}
                      placeholder="Dr. Tafadzwa Moyo"
                    />
                    <TextInput
                      label="Role / Specialty"
                      required
                      value={providerForm.role}
                      onChange={(e) => setProviderForm({ ...providerForm, role: e.target.value })}
                      placeholder="General Practitioner"
                    />
                    <TextInput
                      label="Email"
                      type="email"
                      required
                      value={providerForm.email}
                      onChange={(e) => setProviderForm({ ...providerForm, email: e.target.value })}
                      placeholder="doctor@clinic.co.zw"
                    />
                  </div>
                  <ToggleSwitch
                    checked={providerForm.active}
                    onChange={(val) => setProviderForm({ ...providerForm, active: val })}
                    label="Accepting bookings"
                  />
                  {providerError && (
                    <p role="alert" className="text-xs text-red-600">
                      {providerError}
                    </p>
                  )}
                  <div className="flex justify-end gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setEditingProviderId(null)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" variant="primary">
                      Save provider
                    </Button>
                  </div>
                </form>
              )}

              <div className="divide-y divide-slate-200 border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-xs">
                {providers.map((p) => (
                  <div key={p.id} className="p-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-full bg-slate-100 text-slate-700 font-semibold text-xs flex items-center justify-center shrink-0">
                        {p.initials}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{p.name}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {p.role} · {p.email}
                        </p>
                      </div>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => startEditProvider(p)}>
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. AVAILABILITY */}
          {activeTab === 'availability' && (
            <div className="space-y-4 max-w-3xl">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div className="max-w-xs w-full">
                  <SelectInput
                    label="Provider schedule"
                    value={availProviderId}
                    onChange={(e) => setAvailProviderId(e.target.value)}
                  >
                    {providers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </SelectInput>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Button size="sm" variant="secondary" onClick={copyMondayToWeekdays}>
                    Copy Mon to Mon–Fri
                  </Button>
                  <Button variant="primary" onClick={handleSaveAvailability}>
                    Save weekly hours
                  </Button>
                </div>
              </div>

              {currentAvail && (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-xs">
                  {DAYS.map(({ key, label }) => {
                    const ranges = currentAvail.weekly[key] ?? [];
                    return (
                      <div
                        key={key}
                        className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                      >
                        <div className="w-28 shrink-0 sm:pt-2">
                          <p className="text-sm font-semibold text-slate-900">{label}</p>
                        </div>
                        <div className="flex-1 space-y-2">
                          {ranges.length === 0 ? (
                            <p className="text-xs text-slate-400 sm:pt-2.5">Unavailable</p>
                          ) : (
                            ranges.map((r, idx) => (
                              <div key={idx} className="flex items-center gap-2 flex-wrap">
                                <input
                                  type="time"
                                  value={r.start}
                                  onChange={(e) =>
                                    updateDayRange(key, idx, 'start', e.target.value)
                                  }
                                  className="min-h-[42px] rounded-xl border border-slate-200 px-3 font-mono text-xs text-slate-900 bg-white"
                                />
                                <span className="text-xs text-slate-400">to</span>
                                <input
                                  type="time"
                                  value={r.end}
                                  onChange={(e) => updateDayRange(key, idx, 'end', e.target.value)}
                                  className="min-h-[42px] rounded-xl border border-slate-200 px-3 font-mono text-xs text-slate-900 bg-white"
                                />
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => removeDayRange(key, idx)}
                                  aria-label={`Remove ${label} range`}
                                  className="text-slate-500 hover:text-red-700"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            ))
                          )}
                        </div>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => addDayRange(key)}
                          className="shrink-0 self-start"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add range
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 5. TIME OFF */}
          {activeTab === 'timeoff' && (
            <div className="space-y-5 max-w-3xl">
              <form
                onSubmit={handleAddTimeOff}
                className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs"
              >
                <h2 className="text-base font-semibold text-slate-900">Add provider time off</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <SelectInput
                    label="Provider"
                    value={timeOffForm.providerId}
                    onChange={(e) => setTimeOffForm({ ...timeOffForm, providerId: e.target.value })}
                  >
                    {providers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </SelectInput>
                  <TextInput
                    type="date"
                    label="Start date"
                    value={timeOffForm.startDate}
                    onChange={(e) => setTimeOffForm({ ...timeOffForm, startDate: e.target.value })}
                  />
                  <TextInput
                    type="date"
                    label="End date"
                    value={timeOffForm.endDate}
                    onChange={(e) => setTimeOffForm({ ...timeOffForm, endDate: e.target.value })}
                  />
                  <TextInput
                    label="Reason"
                    placeholder="Annual leave"
                    value={timeOffForm.reason}
                    onChange={(e) => setTimeOffForm({ ...timeOffForm, reason: e.target.value })}
                  />
                </div>
                {timeOffError && (
                  <p role="alert" className="text-xs text-red-600">
                    {timeOffError}
                  </p>
                )}
                <div className="flex justify-end">
                  <Button type="submit" variant="primary" size="sm">
                    <Plus className="h-3.5 w-3.5" />
                    Add time off
                  </Button>
                </div>
              </form>

              <div className="divide-y divide-slate-200 border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-xs">
                {timeOff.length === 0 ? (
                  <p className="p-6 text-center text-xs text-slate-500">
                    No upcoming time off scheduled.
                  </p>
                ) : (
                  timeOff.map((entry) => {
                    const prv = providers.find((p) => p.id === entry.providerId);
                    return (
                      <div key={entry.id} className="p-4 flex items-center justify-between gap-4">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {prv?.name ?? 'Provider'}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                            {formatShortDate(entry.startDate)} – {formatShortDate(entry.endDate)} ·{' '}
                            {entry.reason}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteTimeOff(entry.id)}
                          className="text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </Button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* 6. REMINDER SEQUENCES */}
          {activeTab === 'reminders' && (
            <div className="space-y-4 max-w-3xl">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Reminder sequences</h2>
                <p className="text-xs text-slate-500">
                  Configure automated 24h, 2h, and post-visit follow-up messages and channel
                  fallback order.
                </p>
              </div>

              {reminders.map((step) => {
                const currentChan = activeTemplateChannel[step.key] ?? 'whatsapp';
                return (
                  <div
                    key={step.key}
                    className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <ToggleSwitch
                        checked={step.enabled}
                        onChange={(enabled) => updateReminderStep({ ...step, enabled })}
                        label={step.label}
                        description={step.description}
                      />
                    </div>

                    {step.enabled && (
                      <div className="space-y-4 pt-3 border-t border-slate-100">
                        <div className="space-y-2">
                          <p className="text-xs font-medium text-slate-600">
                            Channel fallback order (tried left to right)
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            {step.channelOrder.map((ch, idx) => (
                              <div
                                key={ch}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800"
                              >
                                <span className="font-mono text-slate-400">{idx + 1}.</span>
                                <span>{CHANNEL_LABELS[ch]}</span>
                                <div className="inline-flex items-center ml-1">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => moveChannel(step, idx, -1)}
                                    aria-label={`Move ${CHANNEL_LABELS[ch]} earlier`}
                                    className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowUp className="h-3 w-3 -rotate-90" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === step.channelOrder.length - 1}
                                    onClick={() => moveChannel(step, idx, 1)}
                                    aria-label={`Move ${CHANNEL_LABELS[ch]} later`}
                                    className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                                  >
                                    <ArrowDown className="h-3 w-3 -rotate-90" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-3">
                          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl w-fit">
                            {(['whatsapp', 'sms', 'email'] as ReminderChannel[]).map((ch) => (
                              <button
                                key={ch}
                                type="button"
                                onClick={() =>
                                  setActiveTemplateChannel((prev) => ({
                                    ...prev,
                                    [step.key]: ch,
                                  }))
                                }
                                className={`min-h-[34px] px-3 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                                  currentChan === ch
                                    ? 'bg-white text-slate-900 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {CHANNEL_LABELS[ch]}
                              </button>
                            ))}
                          </div>

                          <TextareaInput
                            value={step.templates[currentChan]}
                            onChange={(e) => {
                              const val = e.target.value;
                              setReminders((prev) =>
                                prev.map((s) =>
                                  s.key === step.key
                                    ? {
                                        ...s,
                                        templates: { ...s.templates, [currentChan]: val },
                                      }
                                    : s
                                )
                              );
                            }}
                          />

                          {/* Clickable variable insert buttons */}
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[11px] text-slate-500 mr-1">Insert:</span>
                            {TEMPLATE_VARS.map((v) => (
                              <button
                                key={v}
                                type="button"
                                onClick={() => insertVariable(step.key, currentChan, v)}
                                className="min-h-[30px] px-2 py-0.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 font-mono text-[11px] text-slate-700 transition-colors cursor-pointer"
                              >
                                {v}
                              </button>
                            ))}
                          </div>

                          {/* Live message preview */}
                          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-1">
                            <p className="text-[11px] font-medium text-slate-500">
                              Live {CHANNEL_LABELS[currentChan]} preview
                            </p>
                            <p className="text-xs text-slate-800 whitespace-pre-line leading-relaxed">
                              {renderPreviewMessage(step.templates[currentChan])}
                            </p>
                          </div>

                          <div className="flex justify-end">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => updateReminderStep(step)}
                            >
                              Save template
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* 7. TEAM */}
          {activeTab === 'team' && (
            <div className="space-y-5 max-w-2xl">
              <form
                onSubmit={handleInviteTeam}
                className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs"
              >
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Invite team member</h2>
                  <p className="text-xs text-slate-500">
                    Give receptionists or providers access to this branch.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <TextInput
                      label="Work email"
                      type="email"
                      placeholder="colleague@avondaleclinic.co.zw"
                      value={inviteEmail}
                      onChange={(e) => {
                        setInviteEmail(e.target.value);
                        if (inviteError) setInviteError('');
                      }}
                      error={inviteError}
                    />
                  </div>
                  <SelectInput
                    label="Role"
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as TeamMember['role'])}
                  >
                    <option value="reception">Reception</option>
                    <option value="provider">Provider</option>
                    <option value="admin">Admin</option>
                  </SelectInput>
                </div>
                <div className="flex justify-end">
                  <Button type="submit" size="sm" variant="primary">
                    <Mail className="h-3.5 w-3.5" />
                    Send invite
                  </Button>
                </div>
              </form>

              <div className="divide-y divide-slate-200 border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-xs">
                {team.map((member) => (
                  <div key={member.id} className="p-4 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{member.name}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {member.email} · {member.role} · {member.status}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleRemoveTeam(member.id)}
                      className="text-red-700 hover:bg-red-50"
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7. DISCHUB PAYMENTS GATEWAY */}
          {activeTab === 'payments' && dischubDraft && (
            <form
              onSubmit={handleSaveDischub}
              className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 max-w-3xl space-y-6 shadow-xs"
            >
              <div className="rounded-xl bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <DischubLogo dark compact />
                  <p className="text-xs text-slate-300">
                    Accept EcoCash, InnBucks, OneMoney, O'mari, ZimSwitch, Visa & Mastercard on your
                    public booking checkout.
                  </p>
                </div>
                <Link to="/app/payments" className="shrink-0">
                  <button
                    type="button"
                    className="min-h-[38px] px-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    Open ledger
                    <ExternalLink className="h-3.5 w-3.5" />
                  </button>
                </Link>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <ToggleSwitch
                  checked={dischubDraft.enabled}
                  onChange={(val) => setDischubDraft({ ...dischubDraft, enabled: val })}
                  label="Enable Dischub Checkout"
                  description="Show local mobile wallets and cards when a service requires a deposit"
                />
                <div className="inline-flex p-1 rounded-xl bg-slate-100 shrink-0">
                  {(['live', 'sandbox'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setDischubDraft({ ...dischubDraft, mode })}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold capitalize cursor-pointer transition-all ${
                        dischubDraft.mode === mode
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TextInput
                  label="Dischub Merchant ID"
                  value={dischubDraft.merchantId}
                  onChange={(e) => setDischubDraft({ ...dischubDraft, merchantId: e.target.value })}
                />
                <TextInput
                  label="Merchant display name"
                  value={dischubDraft.merchantName}
                  onChange={(e) =>
                    setDischubDraft({ ...dischubDraft, merchantName: e.target.value })
                  }
                />
                <SelectInput
                  label="Settlement currency"
                  value={dischubDraft.settlementCurrency}
                  onChange={(e) =>
                    setDischubDraft({
                      ...dischubDraft,
                      settlementCurrency: e.target.value as 'USD' | 'ZiG',
                    })
                  }
                >
                  <option value="USD">USD — US Dollar</option>
                  <option value="ZiG">ZiG — Zimbabwe Gold</option>
                </SelectInput>
                <TextInput
                  label="Settlement bank / wallet account"
                  value={dischubDraft.settlementAccount}
                  onChange={(e) =>
                    setDischubDraft({ ...dischubDraft, settlementAccount: e.target.value })
                  }
                />
              </div>

              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Enabled local payment methods
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Select which rails patients can choose during online deposit checkout.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ALL_DISCHUB_METHOD_IDS.map((mId) => {
                    const active = dischubDraft.enabledMethods.includes(mId);
                    const meta = DISCHUB_METHODS[mId];
                    return (
                      <button
                        key={mId}
                        type="button"
                        onClick={() => toggleDischubMethod(mId)}
                        className={`rounded-xl border p-3 flex items-center justify-between gap-3 text-left transition-all cursor-pointer ${
                          active
                            ? 'border-teal-600 bg-gradient-to-r from-teal-50/70 to-emerald-50/30 ring-1 ring-teal-600/20'
                            : 'border-slate-200 bg-white hover:border-slate-300 opacity-65'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <PaymentMethodLogo method={mId} size="md" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 truncate">{meta.name}</p>
                            <p className="text-[11px] text-slate-500 truncate">{meta.subtitle}</p>
                          </div>
                        </div>
                        <span
                          className={`h-5 w-5 rounded-full flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-teal-700 text-white'
                              : 'border border-slate-300 bg-slate-50'
                          }`}
                        >
                          {active && <Check className="h-3 w-3" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <ToggleSwitch
                  checked={dischubDraft.autoCaptureDeposit}
                  onChange={(val) =>
                    setDischubDraft({ ...dischubDraft, autoCaptureDeposit: val })
                  }
                  label="Auto-confirm appointment on deposit"
                  description="Immediately mark visits as Confirmed once Dischub verifies payment"
                />
                <Button type="submit" variant="primary" loading={savingDischub}>
                  Save Dischub settings
                </Button>
              </div>
            </form>
          )}

          {/* 9. CALENDAR */}
          {activeTab === 'calendar' && calendarConn && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 max-w-2xl space-y-5 shadow-xs">
              <div className="flex items-start gap-4">
                <div className="h-11 w-11 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-700 shrink-0">
                  <Calendar className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-slate-900">Google Calendar sync</h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Two-way sync blocks clinic slots when providers add personal events and pushes
                    confirmed Remindwell visits directly into Google Calendar.
                  </p>
                </div>
              </div>

              {calendarConn.connected ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-emerald-950">
                      Connected to {calendarConn.calendarName}
                    </p>
                    <p className="text-xs text-emerald-800">{calendarConn.email}</p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={handleDisconnectGoogleCal}>
                    Disconnect
                  </Button>
                </div>
              ) : (
                <div className="pt-1">
                  <Button
                    variant="primary"
                    loading={connectingCal}
                    onClick={handleConnectGoogleCal}
                  >
                    <Calendar className="h-4 w-4" />
                    Connect Google Calendar
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
