import React, { useEffect, useState } from 'react';
import { Calendar, Copy, Plus, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import { RW_CONTENT_SWAP, RW_SPRING_SNAPPY } from '../../packages/ui/motion';
import type {
  Branch,
  CalendarConnection,
  DayKey,
  DischubConfig,
  DischubPaymentMethod,
  DischubTransaction,
  Provider,
  ProviderAvailability,
  ReminderChannel,
  ReminderStep,
  Service,
  TeamMember,
  TimeOff,
} from '../../packages/core/schemas/remindwell';
import { parseAvailabilityRule } from '../../packages/core/assistant/engine';
import { formatCurrency } from '../../packages/core/utils/format';
import {
  ALL_DISCHUB_METHOD_IDS,
  Button,
  CardSkeleton,
  Dialog,
  DISCHUB_METHODS,
  DischubLogo,
  FlatCheck,
  PaymentMethodLogo,
  SelectInput,
  TextareaInput,
  TextInput,
  ToggleSwitch,
  useToast,
} from '../../packages/ui';
import { useWorkspace } from '../../shells/WorkspaceContext';
import { usePageMeta } from '../../packages/core/utils/seo';
import { SystemDocumentationPanel } from '../../components/settings/SystemDocumentationPanel';

type SectionKey =
  | 'branch'
  | 'services'
  | 'providers'
  | 'availability'
  | 'reminders'
  | 'payments'
  | 'team'
  | 'docs';

const SECTION_TABS: Array<{ key: SectionKey; label: string }> = [
  { key: 'branch', label: 'Branch' },
  { key: 'services', label: 'Services' },
  { key: 'providers', label: 'Providers' },
  { key: 'availability', label: 'Hours & Time off' },
  { key: 'reminders', label: 'Reminders' },
  { key: 'payments', label: 'Local deposits' },
  { key: 'team', label: 'Team & Calendar' },
  { key: 'docs', label: 'Documentation & PDF' },
];

const DAY_LABELS: Array<{ key: DayKey; label: string }> = [
  { key: 'mon', label: 'Mon' },
  { key: 'tue', label: 'Tue' },
  { key: 'wed', label: 'Wed' },
  { key: 'thu', label: 'Thu' },
  { key: 'fri', label: 'Fri' },
  { key: 'sat', label: 'Sat' },
  { key: 'sun', label: 'Sun' },
];

export default function SettingsPage() {
  const { showToast } = useToast();
  const { refreshWorkspace, dataVersion } = useWorkspace();

  const [section, setSection] = useState<SectionKey>('branch');
  const [loading, setLoading] = useState(true);

  const [branch, setBranch] = useState<Branch | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [availability, setAvailability] = useState<ProviderAvailability[]>([]);
  const [timeOff, setTimeOff] = useState<TimeOff[]>([]);
  const [reminders, setReminders] = useState<ReminderStep[]>([]);
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [calendar, setCalendar] = useState<CalendarConnection>({
    connected: false,
    provider: 'google',
  });
  const [dischub, setDischub] = useState<DischubConfig | null>(null);
  const [transactions, setTransactions] = useState<DischubTransaction[]>([]);

  const [svcName, setSvcName] = useState('');
  const [svcDuration, setSvcDuration] = useState('30');
  const [svcPrice, setSvcPrice] = useState('45');
  const [svcDeposit, setSvcDeposit] = useState(false);
  const [svcDepositAmt, setSvcDepositAmt] = useState('15');
  const [svcProviderIds, setSvcProviderIds] = useState<string[]>([]);

  const [prvName, setPrvName] = useState('');
  const [prvRole, setPrvRole] = useState('');
  const [prvEmail, setPrvEmail] = useState('');

  const [selectedProvId, setSelectedProvId] = useState('');
  const [nlSchedule, setNlSchedule] = useState(
    "We're open Mon–Fri 8–5, closed on public holidays"
  );
  const [nlPreview, setNlPreview] = useState<ReturnType<typeof parseAvailabilityRule> | null>(
    null
  );

  const [toProviderId, setToProviderId] = useState('');
  const [toStart, setToStart] = useState('');
  const [toEnd, setToEnd] = useState('');
  const [toReason, setToReason] = useState('');

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<TeamMember['role']>('reception');

  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  } | null>(null);

  usePageMeta({
    title: `Settings — ${branch?.name ?? 'Remindwell'}`,
    description: 'Configure branch details, services, hours, reminders, deposits, and team.',
    canonicalPath: '/app/settings',
  });

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([remindwellApi.getSettings(), remindwellApi.getDischubLedger()])
      .then(([s, ledger]) => {
        if (!active) return;
        setBranch(s.branch);
        setServices(s.services);
        setProviders(s.providers);
        setAvailability(s.availability);
        setTimeOff(s.timeOff);
        setReminders(s.reminderSequences);
        setTeam(s.team);
        setCalendar(s.calendarConnection);
        setDischub(s.dischubConfig);
        setTransactions(ledger.transactions);
        if (s.providers[0]) {
          setSelectedProvId((prev) => prev || s.providers[0].id);
          setToProviderId((prev) => prev || s.providers[0].id);
          setSvcProviderIds((prev) => (prev.length ? prev : [s.providers[0].id]));
        }
      })
      .catch(() => {
        if (active) showToast('Could not load settings.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dataVersion, showToast]);

  const publicUrl = branch
    ? `${window.location.origin}/book/${branch.slug}`
    : '';

  const handleSaveBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!branch) return;
    await remindwellApi.updateBranch(branch);
    await refreshWorkspace();
    showToast('Branch details saved.', 'success');
  };

  const handleAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (svcName.trim().length < 2) return;
    const assigned = svcProviderIds.length ? svcProviderIds : providers.map((p) => p.id);
    const created = await remindwellApi.saveService({
      name: svcName.trim(),
      description: '',
      durationMinutes: Math.max(15, Number(svcDuration) || 30),
      priceCents: Math.round((Number(svcPrice) || 0) * 100),
      currency: 'USD',
      providerIds: assigned,
      requireDeposit: svcDeposit,
      depositAmountCents: svcDeposit ? Math.round((Number(svcDepositAmt) || 0) * 100) : 0,
      active: true,
    });
    setServices((prev) => [...prev, created]);
    setSvcName('');
    await refreshWorkspace();
    showToast(`Added service ${created.name}.`, 'success');
  };

  const handleAddProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (prvName.trim().length < 2 || !prvEmail.includes('@')) return;
    const created = await remindwellApi.saveProvider({
      name: prvName.trim(),
      role: prvRole.trim() || 'Clinician',
      email: prvEmail.trim(),
      active: true,
    });
    setProviders((prev) => [...prev, created]);
    setPrvName('');
    setPrvRole('');
    setPrvEmail('');
    await refreshWorkspace();
    showToast(`Added ${created.name}.`, 'success');
  };

  const activeAvail = availability.find((a) => a.providerId === selectedProvId);

  const handleConfirmNlSchedule = async () => {
    if (!nlPreview || !selectedProvId) return;
    const next: ProviderAvailability = {
      providerId: selectedProvId,
      weekly: nlPreview.weekly,
    };
    await remindwellApi.saveAvailability(next);
    setAvailability((prev) => prev.map((a) => (a.providerId === selectedProvId ? next : a)));
    setNlPreview(null);
    showToast(`Schedule updated: ${nlPreview.summary}.`, 'success');
  };

  const handleAddTimeOff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toProviderId || !toStart || !toEnd || !toReason.trim()) return;
    const created = await remindwellApi.addTimeOff({
      providerId: toProviderId,
      startDate: toStart,
      endDate: toEnd,
      reason: toReason.trim(),
    });
    setTimeOff((prev) => [...prev, created]);
    setToReason('');
    showToast('Time off added.', 'success');
  };

  const handleSaveReminder = async (step: ReminderStep) => {
    await remindwellApi.saveReminderStep(step);
    setReminders((prev) => prev.map((r) => (r.key === step.key ? step : r)));
    showToast(`${step.label} reminder saved.`, 'success');
  };

  const handleToggleDischubMethod = async (method: DischubPaymentMethod) => {
    if (!dischub) return;
    const exists = dischub.enabledMethods.includes(method);
    const nextMethods = exists
      ? dischub.enabledMethods.filter((m) => m !== method)
      : [...dischub.enabledMethods, method];
    const updated = await remindwellApi.saveDischubConfig({
      ...dischub,
      enabledMethods: nextMethods,
    });
    setDischub(updated);
    showToast('Payment methods updated.', 'success');
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.includes('@')) return;
    const member = await remindwellApi.inviteTeamMember(inviteEmail.trim(), inviteRole);
    setTeam((prev) => [...prev, member]);
    setInviteEmail('');
    showToast(`Invited ${member.email}.`, 'success');
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="font-mono text-[12px] text-[#78938C]">
          {branch?.name ?? 'Clinic'} · Configuration
        </p>
        <h1 className="font-display text-[28px] sm:text-[36px] font-semibold leading-tight text-[#FAF8F5] mt-1">
          Settings
        </h1>
      </div>

      {/* Wrapping section buttons — zero horizontal scroll on mobile */}
      <nav aria-label="Settings sections" className="flex flex-wrap gap-2">
        {SECTION_TABS.map((tab) => {
          const active = section === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSection(tab.key)}
              className={`relative rw-press min-h-[40px] rounded-[9px] border px-3.5 py-1.5 text-[13px] font-medium cursor-pointer transition-colors ${
                active
                  ? 'border-[#22A89C] text-[#FAF8F5]'
                  : 'bg-[#0C1E1B]/90 text-[#9DB5AF] border-[#1E4039] hover:text-[#FAF8F5] hover:border-[#2C5B52]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="settings-tab-active"
                  transition={RW_SPRING_SNAPPY}
                  className="absolute inset-0 rounded-[8px] bg-gradient-to-b from-[#138A80] to-[#0F766E] rw-gloss-btn"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {loading || !branch ? (
        <CardSkeleton count={3} />
      ) : (
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={section}
            variants={RW_CONTENT_SWAP}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
          {/* BRANCH */}
          {section === 'branch' && (
            <form
              onSubmit={handleSaveBranch}
              className="rw-gloss-card rounded-[12px] border border-[#1E4039] bg-gradient-to-b from-[#0E2420] to-[#091916] rw-specular-rim p-5 sm:p-6 space-y-4 max-w-[680px]"
            >
              <h2 className="font-display text-[20px] font-semibold text-[#FAF8F5]">
                Branch profile
              </h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <TextInput
                  label="Branch name"
                  required
                  value={branch.name}
                  onChange={(e) => setBranch({ ...branch, name: e.target.value })}
                />
                <TextInput
                  label="Booking slug"
                  required
                  value={branch.slug}
                  onChange={(e) => setBranch({ ...branch, slug: e.target.value })}
                />
                <TextInput
                  label="Timezone"
                  value={branch.timezone}
                  onChange={(e) => setBranch({ ...branch, timezone: e.target.value })}
                />
                <TextInput
                  label="Clinic phone"
                  value={branch.phone}
                  onChange={(e) => setBranch({ ...branch, phone: e.target.value })}
                />
              </div>
              <TextInput
                label="Street address"
                value={branch.address}
                onChange={(e) => setBranch({ ...branch, address: e.target.value })}
              />

              <div className="rounded-[8px] border border-[#1A3933] bg-[#071412] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono text-[11px] uppercase text-[#78938C]">
                    Public booking URL
                  </div>
                  <div className="font-mono text-[13px] text-[#A7F3D0] truncate mt-0.5">
                    {publicUrl}
                  </div>
                </div>
                <Button
                  size="sm"
                  tone="dark"
                  variant="secondary"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(publicUrl);
                      showToast('Public booking URL copied.', 'success');
                    } catch {
                      showToast(publicUrl, 'info');
                    }
                  }}
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Copy
                </Button>
              </div>

              <Button type="submit" variant="mint" tone="dark">
                Save branch
              </Button>
            </form>
          )}

          {/* SERVICES */}
          {section === 'services' && (
            <div className="space-y-5">
              <div className="rounded-[12px] border border-[#1A3933] bg-[#0C1E1B] divide-y divide-[#15302B] overflow-hidden">
                {services.map((s) => (
                  <div
                    key={s.id}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-[15px] font-semibold text-[#FAF8F5]">
                        {s.name}
                      </div>
                      <div className="font-mono tabular-nums text-[12px] text-[#9DB5AF] mt-0.5">
                        {s.durationMinutes} min · {formatCurrency(s.priceCents)}
                        {s.requireDeposit
                          ? ` · Deposit ${formatCurrency(s.depositAmountCents)}`
                          : ' · No deposit'}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      tone="dark"
                      variant="ghost"
                      onClick={() =>
                        setConfirmAction({
                          title: `Remove ${s.name}?`,
                          description:
                            'Existing appointments remain on the schedule, but patients will no longer see this service when booking.',
                          confirmLabel: 'Remove service',
                          onConfirm: async () => {
                            await remindwellApi.deleteService(s.id);
                            setServices((prev) => prev.filter((item) => item.id !== s.id));
                            await refreshWorkspace();
                            showToast(`Removed ${s.name}.`, 'info');
                          },
                        })
                      }
                    >
                      <Trash2 className="w-4 h-4 text-[#FCA5A5]" aria-hidden="true" />
                      Remove
                    </Button>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleAddService}
                className="rounded-[12px] border border-[#1A3933] bg-[#0C1E1B] p-5 sm:p-6 space-y-4 max-w-[680px]"
              >
                <h2 className="font-display text-[20px] font-semibold text-[#FAF8F5]">
                  Add a service
                </h2>
                <div className="grid sm:grid-cols-3 gap-3">
                  <TextInput
                    label="Service name"
                    required
                    placeholder="e.g. Dental Scale & Polish"
                    value={svcName}
                    onChange={(e) => setSvcName(e.target.value)}
                    wrapperClassName="sm:col-span-2"
                  />
                  <TextInput
                    label="Duration (min)"
                    type="number"
                    min={15}
                    step={15}
                    value={svcDuration}
                    onChange={(e) => setSvcDuration(e.target.value)}
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <TextInput
                    label="Fee (USD)"
                    type="number"
                    min={0}
                    value={svcPrice}
                    onChange={(e) => setSvcPrice(e.target.value)}
                  />
                  {svcDeposit && (
                    <TextInput
                      label="Deposit amount (USD)"
                      type="number"
                      min={1}
                      value={svcDepositAmt}
                      onChange={(e) => setSvcDepositAmt(e.target.value)}
                    />
                  )}
                </div>
                <ToggleSwitch
                  checked={svcDeposit}
                  onChange={setSvcDeposit}
                  label="Require booking deposit"
                  description="Patients pay this amount via EcoCash, InnBucks, or card to hold the slot."
                />
                <div className="space-y-1.5">
                  <span className="text-[13px] font-medium text-[#C5DAD5]">
                    Clinicians offering this service
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {providers.map((p) => {
                      const active = svcProviderIds.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() =>
                            setSvcProviderIds((prev) =>
                              active
                                ? prev.filter((id) => id !== p.id)
                                : [...prev, p.id]
                            )
                          }
                          className={`px-3 py-1.5 rounded-[8px] border text-[13px] cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#0D352D] border-[#195346] text-[#A7F3D0]'
                              : 'bg-[#071412] border-[#1A3933] text-[#78938C]'
                          }`}
                        >
                          {p.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <Button type="submit" variant="mint" tone="dark">
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Add service
                </Button>
              </form>
            </div>
          )}

          {/* PROVIDERS */}
          {section === 'providers' && (
            <div className="space-y-5">
              <div className="grid sm:grid-cols-2 gap-3">
                {providers.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-[12px] border border-[#1A3933] bg-[#0C1E1B] p-4 flex items-center gap-3.5"
                  >
                    {p.avatarUrl ? (
                      <img
                        src={p.avatarUrl}
                        alt={p.name}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-[10px] object-cover object-top border border-[#1A3933] shrink-0"
                      />
                    ) : (
                      <span className="w-11 h-11 rounded-[10px] bg-[#071412] border border-[#1A3933] font-mono text-[13px] font-semibold text-[#A7F3D0] inline-flex items-center justify-center shrink-0">
                        {p.initials}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="text-[15px] font-semibold text-[#FAF8F5] truncate">
                        {p.name}
                      </div>
                      <div className="text-[13px] text-[#78938C] truncate">
                        {p.role} · {p.email}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleAddProvider}
                className="rounded-[12px] border border-[#1A3933] bg-[#0C1E1B] p-5 sm:p-6 space-y-4 max-w-[680px]"
              >
                <h2 className="font-display text-[20px] font-semibold text-[#FAF8F5]">
                  Add clinician
                </h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  <TextInput
                    label="Full name"
                    required
                    placeholder="Dr. Kudzai Mupfumi"
                    value={prvName}
                    onChange={(e) => setPrvName(e.target.value)}
                  />
                  <TextInput
                    label="Role / specialty"
                    placeholder="Dental Surgeon"
                    value={prvRole}
                    onChange={(e) => setPrvRole(e.target.value)}
                  />
                </div>
                <TextInput
                  label="Email"
                  type="email"
                  required
                  placeholder="clinician@clinic.co.zw"
                  value={prvEmail}
                  onChange={(e) => setPrvEmail(e.target.value)}
                />
                <Button type="submit" variant="mint" tone="dark">
                  Add clinician
                </Button>
              </form>
            </div>
          )}

          {/* AVAILABILITY & TIME OFF */}
          {section === 'availability' && (
            <div className="space-y-5">
              <div className="rounded-[12px] border border-[#1E4A40] bg-[#0D2722] p-5 sm:p-6 space-y-4">
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#5EEAD4]">
                    Natural-language availability setup
                  </span>
                  <h2 className="font-display text-[20px] font-semibold text-[#FAF8F5] mt-1">
                    Describe your clinic hours in plain words
                  </h2>
                </div>

                <div className="grid sm:grid-cols-3 gap-3">
                  <SelectInput
                    label="Clinician"
                    value={selectedProvId}
                    onChange={(e) => setSelectedProvId(e.target.value)}
                    options={providers.map((p) => ({ value: p.id, label: p.name }))}
                  />
                  <TextInput
                    label="Schedule sentence"
                    value={nlSchedule}
                    onChange={(e) => setNlSchedule(e.target.value)}
                    placeholder="We're open Mon–Fri 8–5, closed on public holidays"
                    wrapperClassName="sm:col-span-2"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    tone="dark"
                    variant="secondary"
                    onClick={() =>
                      setNlPreview(parseAvailabilityRule(nlSchedule, activeAvail?.weekly))
                    }
                  >
                    Preview schedule rules
                  </Button>
                </div>

                {nlPreview && (
                  <div className="rounded-[10px] border border-[#1A3933] bg-[#071412] p-4 space-y-3">
                    <div className="text-[13px] font-semibold text-[#A7F3D0]">
                      Parsed rule: {nlPreview.summary}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-7 gap-2 font-mono tabular-nums text-[11px]">
                      {DAY_LABELS.map((d) => (
                        <div
                          key={d.key}
                          className="rounded-[6px] border border-[#1A3933] bg-[#0C1E1B] p-2"
                        >
                          <div className="text-[#78938C]">{d.label}</div>
                          <div className="text-[#FAF8F5] mt-0.5">
                            {nlPreview.weekly[d.key].length
                              ? `${nlPreview.weekly[d.key][0].start}–${nlPreview.weekly[d.key][0].end}`
                              : 'Closed'}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        tone="dark"
                        variant="mint"
                        onClick={() => void handleConfirmNlSchedule()}
                      >
                        Confirm and apply
                      </Button>
                      <Button
                        size="sm"
                        tone="dark"
                        variant="ghost"
                        onClick={() => setNlPreview(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              {activeAvail && (
                <div className="rounded-[12px] border border-[#1A3933] bg-[#0C1E1B] p-5 space-y-3">
                  <h3 className="font-display text-[18px] font-semibold text-[#FAF8F5]">
                    Active weekly hours
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-7 gap-2 font-mono tabular-nums text-[12px]">
                    {DAY_LABELS.map((d) => (
                      <div
                        key={d.key}
                        className="rounded-[8px] border border-[#1A3933] bg-[#071412] p-3"
                      >
                        <div className="text-[#78938C]">{d.label}</div>
                        <div className="text-[#FAF8F5] mt-1">
                          {activeAvail.weekly[d.key].length
                            ? activeAvail.weekly[d.key]
                                .map((r) => `${r.start}–${r.end}`)
                                .join(', ')
                            : 'Closed'}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-[12px] border border-[#1A3933] bg-[#0C1E1B] p-5 space-y-4">
                <h3 className="font-display text-[18px] font-semibold text-[#FAF8F5]">
                  Planned time off
                </h3>
                <div className="space-y-2">
                  {timeOff.map((t) => {
                    const prov = providers.find((p) => p.id === t.providerId);
                    return (
                      <div
                        key={t.id}
                        className="rounded-[8px] border border-[#1A3933] bg-[#071412] px-3.5 py-2.5 flex items-center justify-between gap-2 text-[13px]"
                      >
                        <div>
                          <div className="font-medium text-[#FAF8F5]">
                            {prov?.name ?? 'Clinician'} · {t.reason}
                          </div>
                          <div className="font-mono tabular-nums text-[12px] text-[#78938C]">
                            {t.startDate} to {t.endDate}
                          </div>
                        </div>
                        <Button
                          size="sm"
                          tone="dark"
                          variant="ghost"
                          onClick={() =>
                            setConfirmAction({
                              title: 'Remove time off?',
                              description: `This re-opens ${prov?.name ?? 'the clinician'}’s calendar between ${t.startDate} and ${t.endDate}.`,
                              confirmLabel: 'Remove',
                              onConfirm: async () => {
                                await remindwellApi.deleteTimeOff(t.id);
                                setTimeOff((prev) => prev.filter((item) => item.id !== t.id));
                                showToast('Time off removed.', 'info');
                              },
                            })
                          }
                        >
                          Remove
                        </Button>
                      </div>
                    );
                  })}
                </div>

                <form onSubmit={handleAddTimeOff} className="grid sm:grid-cols-4 gap-3 pt-2">
                  <SelectInput
                    label="Clinician"
                    value={toProviderId}
                    onChange={(e) => setToProviderId(e.target.value)}
                    options={providers.map((p) => ({ value: p.id, label: p.name }))}
                  />
                  <TextInput
                    label="Start date"
                    type="date"
                    required
                    value={toStart}
                    onChange={(e) => setToStart(e.target.value)}
                  />
                  <TextInput
                    label="End date"
                    type="date"
                    required
                    value={toEnd}
                    onChange={(e) => setToEnd(e.target.value)}
                  />
                  <TextInput
                    label="Reason"
                    required
                    placeholder="Conference or leave"
                    value={toReason}
                    onChange={(e) => setToReason(e.target.value)}
                  />
                  <div className="sm:col-span-4">
                    <Button type="submit" size="sm" tone="dark" variant="secondary">
                      Add time off
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* REMINDERS */}
          {section === 'reminders' && (
            <div className="space-y-4">
              {reminders.map((step) => (
                <div
                  key={step.key}
                  className="rounded-[12px] border border-[#1A3933] bg-[#0C1E1B] p-5 space-y-4"
                >
                  <ToggleSwitch
                    checked={step.enabled}
                    onChange={(enabled) => void handleSaveReminder({ ...step, enabled })}
                    label={step.label}
                    description={step.description}
                  />
                  <div className="text-[12px] font-mono text-[#78938C]">
                    Channel order:{' '}
                    {step.channelOrder
                      .map((c: ReminderChannel) => c.toUpperCase())
                      .join(' → ')}
                  </div>
                  <TextareaInput
                    label="WhatsApp template"
                    rows={2}
                    value={step.templates.whatsapp}
                    onChange={(e) =>
                      setReminders((prev) =>
                        prev.map((r) =>
                          r.key === step.key
                            ? {
                                ...r,
                                templates: { ...r.templates, whatsapp: e.target.value },
                              }
                            : r
                        )
                      )
                    }
                  />
                  <Button
                    size="sm"
                    tone="dark"
                    variant="secondary"
                    onClick={() => void handleSaveReminder(step)}
                  >
                    Save template
                  </Button>
                </div>
              ))}
            </div>
          )}

          {/* LOCAL DEPOSITS (DISCHUB) */}
          {section === 'payments' && dischub && (
            <div className="space-y-5">
              <div className="rounded-[12px] border border-[#1A3933] bg-[#0C1E1B] p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <DischubLogo dark />
                  <span className="font-mono text-[12px] text-[#A7F3D0]">
                    {dischub.merchantId} · {dischub.settlementAccount}
                  </span>
                </div>

                <p className="text-[13px] text-[#9DB5AF]">
                  Select which Zimbabwe mobile wallets and cards patients can use for booking deposits.
                </p>

                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {ALL_DISCHUB_METHOD_IDS.map((method) => {
                    const meta = DISCHUB_METHODS[method];
                    const active = dischub.enabledMethods.includes(method);
                    return (
                      <button
                        key={method}
                        type="button"
                        onClick={() => void handleToggleDischubMethod(method)}
                        className={`rounded-[10px] border p-3 flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#0D352D] border-[#195346]'
                            : 'bg-[#071412] border-[#1A3933] opacity-65'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PaymentMethodLogo method={method} size="sm" />
                          <div className="min-w-0">
                            <div className="text-[13px] font-medium text-[#FAF8F5] truncate">
                              {meta.name}
                            </div>
                            <div className="text-[11px] text-[#78938C] truncate">
                              {meta.shortDesc}
                            </div>
                          </div>
                        </div>
                        {active && <FlatCheck size={14} className="text-[#A7F3D0]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-[12px] border border-[#1A3933] bg-[#0C1E1B] overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#1A3933]">
                  <h2 className="font-display text-[18px] font-semibold text-[#FAF8F5]">
                    Recent deposits
                  </h2>
                </div>
                <div className="divide-y divide-[#15302B]">
                  {transactions.slice(0, 6).map((tx) => (
                    <div
                      key={tx.id}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-[13px]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PaymentMethodLogo method={tx.method} size="sm" />
                        <div className="min-w-0">
                          <div className="font-medium text-[#FAF8F5] truncate">
                            {tx.patientName} · {tx.serviceName}
                          </div>
                          <div className="font-mono text-[11px] text-[#78938C]">
                            {tx.reference} · {tx.payerAccount}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono tabular-nums text-[13px] text-[#A7F3D0]">
                          {formatCurrency(tx.amountCents)}
                        </span>
                        {tx.status === 'paid' ? (
                          <Button
                            size="sm"
                            tone="dark"
                            variant="ghost"
                            onClick={() =>
                              setConfirmAction({
                                title: `Refund ${formatCurrency(tx.amountCents)}?`,
                                description: `This returns the deposit to ${tx.patientName} (${tx.payerAccount}).`,
                                confirmLabel: 'Refund deposit',
                                onConfirm: async () => {
                                  const updated =
                                    await remindwellApi.refundDischubTransaction(tx.id);
                                  setTransactions((prev) =>
                                    prev.map((item) =>
                                      item.id === tx.id ? updated : item
                                    )
                                  );
                                  showToast('Deposit refunded.', 'info');
                                },
                              })
                            }
                          >
                            Refund
                          </Button>
                        ) : (
                          <span className="font-mono text-[11px] uppercase text-[#78938C]">
                            {tx.status}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TEAM & CALENDAR */}
          {section === 'team' && (
            <div className="space-y-5 max-w-[680px]">
              <div className="rounded-[12px] border border-[#1A3933] bg-[#0C1E1B] p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-[20px] font-semibold text-[#FAF8F5]">
                      Google Calendar sync
                    </h2>
                    <p className="text-[13px] text-[#78938C] mt-0.5">
                      {calendar.connected
                        ? `Connected to ${calendar.email}`
                        : 'Mirror clinic appointments to your reception Google Calendar.'}
                    </p>
                  </div>
                  {calendar.connected ? (
                    <Button
                      size="sm"
                      tone="dark"
                      variant="secondary"
                      onClick={async () => {
                        const next = await remindwellApi.disconnectGoogleCalendar();
                        setCalendar(next);
                        showToast('Google Calendar disconnected.', 'info');
                      }}
                    >
                      Disconnect
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      tone="dark"
                      variant="mint"
                      onClick={async () => {
                        const next = await remindwellApi.connectGoogleCalendar();
                        setCalendar(next);
                        showToast('Google Calendar connected.', 'success');
                      }}
                    >
                      <Calendar className="w-4 h-4" aria-hidden="true" />
                      Connect Google Calendar
                    </Button>
                  )}
                </div>
              </div>

              <div className="rounded-[12px] border border-[#1A3933] bg-[#0C1E1B] p-5 sm:p-6 space-y-4">
                <h2 className="font-display text-[20px] font-semibold text-[#FAF8F5]">
                  Clinic team
                </h2>
                <div className="space-y-2">
                  {team.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-[8px] border border-[#1A3933] bg-[#071412] px-3.5 py-2.5 flex items-center justify-between gap-2 text-[13px]"
                    >
                      <div>
                        <div className="font-medium text-[#FAF8F5]">{m.name}</div>
                        <div className="font-mono text-[11px] text-[#78938C]">
                          {m.email} · {m.role} · {m.status}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        tone="dark"
                        variant="ghost"
                        onClick={() =>
                          setConfirmAction({
                            title: `Remove ${m.name}?`,
                            description: `${m.email} will immediately lose access to this clinic workspace.`,
                            confirmLabel: 'Remove member',
                            onConfirm: async () => {
                              await remindwellApi.removeTeamMember(m.id);
                              setTeam((prev) => prev.filter((item) => item.id !== m.id));
                              showToast(`Removed ${m.name}.`, 'info');
                            },
                          })
                        }
                      >
                        Remove
                      </Button>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleInvite} className="grid sm:grid-cols-3 gap-3 pt-2">
                  <TextInput
                    label="Staff email"
                    type="email"
                    required
                    placeholder="desk@clinic.co.zw"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    wrapperClassName="sm:col-span-2"
                  />
                  <SelectInput
                    label="Role"
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as TeamMember['role'])}
                    options={[
                      { value: 'reception', label: 'Reception' },
                      { value: 'provider', label: 'Clinician' },
                      { value: 'admin', label: 'Admin' },
                    ]}
                  />
                  <div className="sm:col-span-3">
                    <Button type="submit" size="sm" tone="dark" variant="mint">
                      Send invite
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* SYSTEM DOCUMENTATION & DOWNLOADABLE PDFS */}
          {section === 'docs' && (
            <SystemDocumentationPanel
              branch={branch}
              services={services}
              providers={providers}
              availability={availability}
              reminders={reminders}
              dischub={dischub}
            />
          )}
          </motion.div>
        </AnimatePresence>
      )}

      <Dialog
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        title={confirmAction?.title ?? ''}
        description={confirmAction?.description}
        confirmLabel={confirmAction?.confirmLabel ?? 'Confirm'}
        confirmVariant="danger"
        onConfirm={async () => {
          const fn = confirmAction?.onConfirm;
          setConfirmAction(null);
          if (fn) await fn();
        }}
      />
    </div>
  );
}
