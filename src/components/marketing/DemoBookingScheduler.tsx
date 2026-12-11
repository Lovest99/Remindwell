import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CheckSquare, Clock, Download, Square, Video } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  remindwellApi,
  type DemoRequestResponse,
} from '../../packages/core/api-client/remindwell';
import { addDays, getTodayISO } from '../../packages/core/utils/format';
import { downloadDemoICS } from '../../packages/core/utils/ics';
import {
  downloadDemoBriefPdf,
  downloadMarketingBrochurePdf,
} from '../../packages/core/utils/pdfDocs';
import {
  Button,
  buttonClasses,
  FlatCheck,
  SelectInput,
  TextareaInput,
  TextInput,
  useToast,
} from '../../packages/ui';
import { RW_CONTENT_SWAP, RW_SPRING_SNAPPY } from '../../packages/ui/motion';

const MEETING_FORMATS: Array<{
  id: 'whatsapp_video' | 'google_meet' | 'onsite_harare';
  label: string;
  desc: string;
}> = [
  { id: 'whatsapp_video', label: 'WhatsApp Video', desc: 'Direct call to desk phone' },
  { id: 'google_meet', label: 'Google Meet', desc: 'Browser screen share' },
  { id: 'onsite_harare', label: 'In-person Harare', desc: 'Visit at your clinic' },
];

const PRIORITY_OPTIONS = [
  'Cut no-shows with WhatsApp reminders',
  'Collect EcoCash & InnBucks deposits',
  'Backfill cancelled slots automatically',
  'Multi-branch reporting & oversight',
];

function getNextBusinessDays(count = 5): Array<{ iso: string; dayName: string; dateLabel: string }> {
  const days: Array<{ iso: string; dayName: string; dateLabel: string }> = [];
  let offset = 1;
  while (days.length < count && offset < 16) {
    const iso = addDays(getTodayISO(), offset);
    const dt = new Date(`${iso}T00:00:00`);
    const dow = dt.getDay();
    if (dow !== 0 && dow !== 6) {
      days.push({
        iso,
        dayName: dt.toLocaleDateString('en-US', { weekday: 'short' }),
        dateLabel: dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      });
    }
    offset += 1;
  }
  return days;
}

interface DemoBookingSchedulerProps {
  initialPlan?: string;
  onPlanChange?: (plan: string) => void;
  onPrioritiesChange?: (priorities: string[]) => void;
}

export function DemoBookingScheduler({
  initialPlan = 'growth',
  onPlanChange,
  onPrioritiesChange,
}: DemoBookingSchedulerProps) {
  const { showToast } = useToast();
  const businessDays = useMemo(() => getNextBusinessDays(5), []);

  const [preferredDate, setPreferredDate] = useState(() => businessDays[0]?.iso ?? getTodayISO());
  const [slots, setSlots] = useState<Array<{ time: string; available: boolean }>>([
    { time: '09:00', available: true },
    { time: '10:30', available: true },
    { time: '12:00', available: true },
    { time: '14:30', available: true },
    { time: '16:00', available: true },
  ]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [preferredTime, setPreferredTime] = useState('10:30');
  const [meetingFormat, setMeetingFormat] = useState<
    'whatsapp_video' | 'google_meet' | 'onsite_harare'
  >('whatsapp_video');

  const [clinicName, setClinicName] = useState('');
  const [clinicType, setClinicType] = useState('Dental & General Medical');
  const [branches, setBranches] = useState('1 branch');
  const [clinicians, setClinicians] = useState('4-10');
  const [plan, setPlan] = useState(
    ['starter', 'growth', 'enterprise'].includes(initialPlan) ? initialPlan : 'growth'
  );
  const [currentSystem, setCurrentSystem] = useState('Paper appointment book');

  const [contactName, setContactName] = useState('');
  const [role, setRole] = useState('Practice Director / Owner');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [priorities, setPriorities] = useState<string[]>([
    'Cut no-shows with WhatsApp reminders',
    'Collect EcoCash & InnBucks deposits',
  ]);
  const [notes, setNotes] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<DemoRequestResponse['request'] | null>(null);

  useEffect(() => {
    let active = true;
    setSlotsLoading(true);
    remindwellApi
      .getDemoSlots(preferredDate)
      .then((res) => {
        if (!active) return;
        setSlots(res.slots);
        if (!res.slots.some((s) => s.time === preferredTime && s.available)) {
          const firstOpen = res.slots.find((s) => s.available);
          if (firstOpen) setPreferredTime(firstOpen.time);
        }
      })
      .catch(() => {
        // Fallback smoothly to default open slots
      })
      .finally(() => {
        if (active) setSlotsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [preferredDate]);

  const togglePriority = (item: string) => {
    const next = priorities.includes(item)
      ? priorities.filter((p) => p !== item)
      : [...priorities, item];
    setPriorities(next);
    onPrioritiesChange?.(next);
  };

  const handlePlanChange = (nextPlan: string) => {
    setPlan(nextPlan);
    onPlanChange?.(nextPlan);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const nextErrors: Record<string, string> = {};
    if (clinicName.trim().length < 2) nextErrors.clinicName = 'Enter your clinic or practice name';
    if (contactName.trim().length < 2) nextErrors.contactName = 'Enter your full name';
    if (!/^[+\d\s()-]{7,20}$/.test(phone.trim())) {
      nextErrors.phone = 'Enter a valid WhatsApp number (e.g. +263 77 241 8810)';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Enter a valid work email address';
    }
    if (!preferredTime) nextErrors.preferredTime = 'Select an open 15-minute slot';
    if (priorities.length === 0) nextErrors.priorities = 'Choose at least one clinic goal';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    try {
      const res = await remindwellApi.submitDemoRequest({
        clinicName: clinicName.trim(),
        clinicType,
        branches,
        clinicians,
        plan,
        currentSystem,
        contactName: contactName.trim(),
        role,
        phone: phone.trim(),
        email: email.trim(),
        preferredDate,
        preferredTime,
        meetingFormat,
        priorities,
        notes: notes.trim() || undefined,
      });
      setSubmitted(res.request);
      showToast(`Demo confirmed · Ref ${res.request.refCode}`, 'success');
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Could not confirm your demo slot. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const formatName =
    MEETING_FORMATS.find((f) => f.id === submitted?.meetingFormat)?.label ?? 'WhatsApp Video';

  return (
    <AnimatePresence mode="wait">
      {submitted ? (
        <motion.div
          key="demo-receipt"
          variants={RW_CONTENT_SWAP}
          initial="hidden"
          animate="visible"
          exit="exit"
          className="space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center justify-center w-11 h-11 rounded-[10px] bg-[#D1FAE5] text-[#065F46] shrink-0 rw-specular-rim-light">
                <FlatCheck size={22} strokeWidth={2.8} />
              </span>
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#0F766E]">
                  Walkthrough reserved
                </p>
                <h2 className="font-display text-[24px] font-semibold text-[#0B1F1C]">
                  Demo scheduled for {submitted.clinicName}
                </h2>
              </div>
            </div>
            <span className="font-mono tabular-nums text-[12px] text-[#465B56] border border-[#E4DDD0] rounded-[6px] px-2.5 py-1 bg-[#FAF7F2]">
              Ref {submitted.refCode}
            </span>
          </div>

          {/* Confirmed Slot Receipt */}
          <div className="rounded-[10px] border border-[#E4DDD0] bg-[#FAF7F2] divide-y sm:divide-y-0 sm:divide-x divide-[#E4DDD0] grid sm:grid-cols-3 rw-specular-rim-light">
          <div className="p-4">
            <div className="font-mono text-[11px] uppercase text-[#5A6C68]">Date & Time</div>
            <div className="font-mono tabular-nums text-[14px] font-semibold text-[#0B1F1C] mt-1">
              {submitted.preferredDate} · {submitted.preferredTime} CAT
            </div>
          </div>
          <div className="p-4">
            <div className="font-mono text-[11px] uppercase text-[#5A6C68]">Format</div>
            <div className="text-[14px] font-semibold text-[#0B1F1C] mt-1">{formatName}</div>
          </div>
          <div className="p-4">
            <div className="font-mono text-[11px] uppercase text-[#5A6C68]">WhatsApp & Email</div>
            <div className="text-[13px] font-medium text-[#0B1F1C] truncate mt-1">
              {submitted.phone}
            </div>
          </div>
        </div>

        <p className="text-[14px] text-[#465B56] leading-relaxed">
          We sent confirmation details to <span className="font-medium text-[#0B1F1C]">{submitted.email}</span> and will message{' '}
          <span className="font-mono text-[#0B1F1C]">{submitted.phone}</span> 15 minutes before the session with your live clinic test link.
        </p>

        {/* Actionable Calendar + PDF Brief Downloads */}
        <div className="rounded-[10px] border border-[#E4DDD0] bg-[#FFFFFF] p-4 flex flex-wrap gap-2.5">
          <Button
            type="button"
            size="sm"
            variant="primary"
            tone="light"
            onClick={() =>
              downloadDemoICS({
                refCode: submitted.refCode,
                clinicName: submitted.clinicName,
                contactName: submitted.contactName,
                dateISO: submitted.preferredDate || preferredDate,
                startTime: submitted.preferredTime || preferredTime,
                meetingFormat: formatName,
              })
            }
          >
            <Calendar className="w-4 h-4" aria-hidden="true" />
            Add to calendar (.ics)
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            tone="light"
            onClick={() => downloadDemoBriefPdf(submitted)}
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Download Demo Brief PDF
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            tone="light"
            onClick={() => downloadMarketingBrochurePdf()}
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Marketing Brochure PDF
          </Button>
        </div>

        <div className="pt-2 border-t border-[#E4DDD0] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/app"
              className={buttonClasses({ variant: 'primary', size: 'sm', tone: 'light' })}
            >
              Explore live workspace
            </Link>
            <Link
              to="/book/avondale-main"
              className={buttonClasses({ variant: 'secondary', size: 'sm', tone: 'light' })}
            >
              Try patient booking
            </Link>
          </div>
          <button
            type="button"
            onClick={() => setSubmitted(null)}
            className="text-[13px] text-[#0F766E] hover:underline underline-offset-4 cursor-pointer"
          >
            Book another clinic slot
          </button>
        </div>
      </motion.div>
      ) : (
        <motion.form
          key="demo-form"
          variants={RW_CONTENT_SWAP}
          initial="hidden"
          animate="visible"
          exit="exit"
          onSubmit={handleSubmit}
          className="space-y-6"
          noValidate
        >
          {submitError && (
            <div
              role="alert"
              className="rounded-[8px] border border-[#FCA5A5] bg-[#FEE2E2] px-3.5 py-2.5 text-[13px] text-[#7F1D1D]"
            >
              {submitError}
            </div>
          )}

          {/* STEP 1: Pick Day, Time Slot & Meeting Format */}
          <div className="space-y-3 pb-5 border-b border-[#E4DDD0]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] font-semibold text-[#0F766E]">01</span>
                <h3 className="text-[14px] font-semibold text-[#0B1F1C]">
                  Pick a 15-minute slot (Harare CAT)
                </h3>
              </div>
              <span className="font-mono text-[11px] text-[#5A6C68] flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                Africa/Harare
              </span>
            </div>

            <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="Preferred demo day">
              {businessDays.map((day) => {
                const active = day.iso === preferredDate;
                return (
                  <motion.button
                    key={day.iso}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setPreferredDate(day.iso)}
                    className={`relative rounded-[8px] border py-2 px-1.5 text-center transition-colors cursor-pointer ${
                      active
                        ? 'border-[#0B1F1C] text-[#FAF8F5]'
                        : 'bg-[#FAF7F2] border-[#DFD7C8] text-[#0B1F1C] hover:border-[#0F766E]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="demo-day-active"
                        transition={RW_SPRING_SNAPPY}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-[7px] bg-gradient-to-b from-[#13322D] to-[#0B1F1C] rw-gloss-btn"
                      />
                    )}
                    <div className="relative z-10 text-[11px] opacity-80">{day.dayName}</div>
                    <div className="relative z-10 font-mono tabular-nums text-[12px] font-semibold mt-0.5">
                      {day.dateLabel}
                    </div>
                  </motion.button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2" role="radiogroup" aria-label="Preferred demo time">
              {slots.map((slot) => {
                const active = slot.time === preferredTime && slot.available;
                return (
                  <motion.button
                    key={slot.time}
                    type="button"
                    whileTap={slot.available && !slotsLoading ? { scale: 0.95 } : undefined}
                    disabled={!slot.available || slotsLoading}
                    onClick={() => setPreferredTime(slot.time)}
                    className={`relative min-h-[40px] rounded-[8px] border font-mono tabular-nums text-[13px] font-medium transition-colors ${
                      !slot.available
                        ? 'bg-[#F2EDE3] border-[#E4DDD0] text-[#9AA8A4] line-through cursor-not-allowed'
                        : active
                        ? 'border-[#0F766E] text-[#FAF8F5] cursor-pointer'
                        : 'bg-[#FFFFFF] border-[#DFD7C8] text-[#0B1F1C] hover:border-[#0F766E] cursor-pointer'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="demo-slot-active"
                        transition={RW_SPRING_SNAPPY}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-[7px] bg-gradient-to-b from-[#138A80] to-[#0F766E] rw-gloss-btn"
                      />
                    )}
                    <span className="relative z-10">{slot.time}</span>
                  </motion.button>
                );
              })}
            </div>
            {errors.preferredTime && (
              <p className="text-[12px] text-[#B91C1C]">{errors.preferredTime}</p>
            )}

            <div className="grid sm:grid-cols-3 gap-2 pt-1" role="radiogroup" aria-label="Meeting format">
              {MEETING_FORMATS.map((fmt) => {
                const active = meetingFormat === fmt.id;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setMeetingFormat(fmt.id)}
                    className={`relative rounded-[8px] border p-2.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#0F766E]'
                        : 'bg-[#FFFFFF] border-[#DFD7C8] hover:border-[#9DB5AF]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="demo-format-active"
                        transition={RW_SPRING_SNAPPY}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-[7px] bg-[#ECFDF5] rw-specular-rim-light"
                      />
                    )}
                    <div className="relative z-10 flex items-center gap-1.5 text-[12px] font-semibold text-[#0B1F1C]">
                      <Video className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                      {fmt.label}
                    </div>
                    <div className="relative z-10 text-[11px] text-[#5A6C68] mt-0.5">{fmt.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

      {/* STEP 2: Clinic Profile */}
      <div className="space-y-3.5 pb-5 border-b border-[#E4DDD0]">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-semibold text-[#0F766E]">02</span>
          <h3 className="text-[14px] font-semibold text-[#0B1F1C]">
            Clinic profile & scheduling setup
          </h3>
        </div>

        <div className="grid sm:grid-cols-2 gap-3.5">
          <TextInput
            label="Clinic or practice name"
            required
            placeholder="e.g. Avondale Medical & Dental"
            value={clinicName}
            onChange={(e) => setClinicName(e.target.value)}
            error={errors.clinicName}
          />
          <SelectInput
            label="Practice specialty"
            value={clinicType}
            onChange={(e) => setClinicType(e.target.value)}
            options={[
              { value: 'Dental & General Medical', label: 'Dental & General Medical' },
              { value: 'Dental Practice', label: 'Dental Practice' },
              { value: 'General Practitioner (GP)', label: 'General Practitioner (GP)' },
              { value: 'Physiotherapy & Rehab', label: 'Physiotherapy & Rehab' },
              { value: 'Eye & Specialist Centre', label: 'Eye & Specialist Centre' },
              { value: 'Multi-Specialty Polyclinic', label: 'Multi-Specialty Polyclinic' },
            ]}
          />
        </div>

        <div className="grid sm:grid-cols-3 gap-3.5">
          <SelectInput
            label="Branches"
            value={branches}
            onChange={(e) => setBranches(e.target.value)}
            options={[
              { value: '1 branch', label: '1 branch' },
              { value: '2-3 branches', label: '2 to 3 branches' },
              { value: '4+ branches', label: '4+ branches' },
            ]}
          />
          <SelectInput
            label="Clinicians"
            value={clinicians}
            onChange={(e) => setClinicians(e.target.value)}
            options={[
              { value: '1-3', label: '1 to 3 clinicians' },
              { value: '4-10', label: '4 to 10 clinicians' },
              { value: '11+', label: '11+ clinicians' },
            ]}
          />
          <SelectInput
            label="Plan interest"
            value={plan}
            onChange={(e) => handlePlanChange(e.target.value)}
            options={[
              { value: 'starter', label: 'Starter ($49/mo)' },
              { value: 'growth', label: 'Growth ($119/mo)' },
              { value: 'enterprise', label: 'Enterprise (Custom)' },
            ]}
          />
        </div>

        <SelectInput
          label="How do you manage bookings today?"
          value={currentSystem}
          onChange={(e) => setCurrentSystem(e.target.value)}
          options={[
            { value: 'Paper appointment book', label: 'Paper appointment book / register' },
            { value: 'WhatsApp + spreadsheet', label: 'WhatsApp messages + Excel/Sheets' },
            { value: 'Google Calendar', label: 'Google Calendar' },
            { value: 'Legacy clinic software', label: 'Existing practice software' },
            { value: 'Opening new clinic', label: 'Opening a new clinic branch' },
          ]}
        />
      </div>

      {/* STEP 3: Contact & Priorities */}
      <div className="space-y-3.5">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-semibold text-[#0F766E]">03</span>
          <h3 className="text-[14px] font-semibold text-[#0B1F1C]">
            Contact details & session focus
          </h3>
        </div>

        <div className="grid sm:grid-cols-2 gap-3.5">
          <TextInput
            label="Your full name"
            required
            placeholder="Dr. Tendai Moyo"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            error={errors.contactName}
          />
          <SelectInput
            label="Your role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            options={[
              { value: 'Practice Director / Owner', label: 'Practice Director / Owner' },
              { value: 'Lead Clinician', label: 'Lead Clinician' },
              { value: 'Clinic Manager', label: 'Clinic Manager' },
              { value: 'Head Receptionist', label: 'Head Receptionist' },
            ]}
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-3.5">
          <TextInput
            label="WhatsApp number"
            required
            type="tel"
            placeholder="+263 77 241 8810"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            error={errors.phone}
          />
          <TextInput
            label="Work email"
            required
            type="email"
            placeholder="name@clinic.co.zw"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={errors.email}
          />
        </div>

        <div className="space-y-2 pt-1">
          <div className="text-[13px] font-medium text-[#0B1F1C]">
            What should we focus on during the 15-minute call?
          </div>
          <div className="grid sm:grid-cols-2 gap-2">
            {PRIORITY_OPTIONS.map((item) => {
              const checked = priorities.includes(item);
              return (
                <motion.button
                  key={item}
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => togglePriority(item)}
                  className={`rounded-[8px] border px-3 py-2 text-left flex items-start gap-2 text-[12px] cursor-pointer transition-colors ${
                    checked
                      ? 'bg-[#ECFDF5] border-[#0F766E] text-[#0B1F1C] font-medium rw-specular-rim-light'
                      : 'bg-[#FFFFFF] border-[#DFD7C8] text-[#465B56] hover:border-[#9DB5AF]'
                  }`}
                >
                  {checked ? (
                    <CheckSquare
                      className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <Square
                      className="w-4 h-4 text-[#9DB5AF] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <span>{item}</span>
                </motion.button>
              );
            })}
          </div>
          {errors.priorities && (
            <p className="text-[12px] text-[#B91C1C]">{errors.priorities}</p>
          )}
        </div>

        <TextareaInput
          label="Anything specific about your desk or hours? (optional)"
          rows={2}
          placeholder="e.g. Saturday mornings, deposit rules for root canals, or multiple branches"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <div className="pt-1 space-y-2.5">
        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          tone="light"
          disabled={submitting}
        >
          {submitting
            ? 'Confirming demo slot…'
            : `Book 15-min walkthrough · ${preferredDate} at ${preferredTime}`}
        </Button>
        <p className="text-[12px] text-[#5A6C68] text-center">
          Confirmed immediately from hello@remindwell.co.zw · Zero obligation or marketing drip emails.
        </p>
      </div>
        </motion.form>
      )}
    </AnimatePresence>
  );
}
