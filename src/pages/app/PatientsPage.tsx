import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Calendar,
  AlertCircle,
  ChevronRight,
  Phone,
  Mail,
  AlertTriangle,
  Send,
  UserPlus,
} from 'lucide-react';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import type {
  Appointment,
  DischubTransaction,
  Patient,
} from '../../packages/core/schemas/remindwell';
import {
  formatCurrency,
  formatLongDate,
  formatRelativeTimestamp,
  formatShortDate,
  getTodayISO,
} from '../../packages/core/utils/format';
import {
  Button,
  DISCHUB_METHODS,
  Drawer,
  PaymentMethodLogo,
  SelectInput,
  StatusPill,
  TableSkeleton,
  TextareaInput,
  TextInput,
  useToast,
} from '../../packages/ui';

type NoShowFilter = 'all' | 'zero' | 'has_noshow' | 'high_risk';

function calcNoShowRate(p: Patient): number {
  const denom = p.totalVisits + p.noShowCount;
  if (denom === 0) return 0;
  return Math.round((p.noShowCount / denom) * 100);
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0]?.toUpperCase() ?? '')
    .join('');
}

export function PatientsPage() {
  const { showToast } = useToast();
  const todayISO = useMemo(() => getTodayISO(), []);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [transactions, setTransactions] = useState<DischubTransaction[]>([]);

  const [search, setSearch] = useState('');
  const [noShowFilter, setNoShowFilter] = useState<NoShowFilter>('all');
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);

  const [noteText, setNoteText] = useState('');
  const [noteError, setNoteError] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  // New Patient Drawer
  const [newPatientOpen, setNewPatientOpen] = useState(false);
  const [newPatientForm, setNewPatientForm] = useState({ name: '', phone: '', email: '' });
  const [newPatientError, setNewPatientError] = useState('');
  const [savingNewPatient, setSavingNewPatient] = useState(false);

  const loadPatients = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await remindwellApi.getPatients();
      setPatients(res.patients);
      setAppointments(res.appointments);
      setTransactions(res.transactions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load patients.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return patients.filter((p) => {
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q) ||
        (p.email ?? '').toLowerCase().includes(q);
      if (!matchesQuery) return false;

      const rate = calcNoShowRate(p);
      if (noShowFilter === 'zero') return p.noShowCount === 0;
      if (noShowFilter === 'has_noshow') return p.noShowCount > 0;
      if (noShowFilter === 'high_risk') return rate >= 20;
      return true;
    });
  }, [patients, search, noShowFilter]);

  const patientAppointments = useMemo(() => {
    if (!selectedPatient) return { upcoming: [], history: [] };
    const mine = appointments
      .filter((a) => a.patientId === selectedPatient.id)
      .sort((a, b) =>
        a.date === b.date ? b.startTime.localeCompare(a.startTime) : b.date.localeCompare(a.date)
      );

    const upcoming = mine
      .filter((a) => a.date >= todayISO && a.status !== 'cancelled' && a.status !== 'no_show')
      .reverse();
    const history = mine.filter((a) => !upcoming.includes(a));
    return { upcoming, history };
  }, [selectedPatient, appointments, todayISO]);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient) return;
    if (noteText.trim().length < 2) {
      setNoteError('Please enter at least 2 characters for the note.');
      return;
    }
    setNoteError('');
    setSavingNote(true);
    try {
      const updated = await remindwellApi.addPatientNote(selectedPatient.id, noteText);
      setSelectedPatient(updated);
      setPatients((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setNoteText('');
      showToast('Patient note saved', 'success');
    } catch {
      showToast('Failed to save note', 'error');
    } finally {
      setSavingNote(false);
    }
  };

  const patientTransactions = useMemo(() => {
    if (!selectedPatient) return [];
    return transactions.filter(
      (t) =>
        t.patientName.toLowerCase() === selectedPatient.name.toLowerCase() ||
        t.patientPhone === selectedPatient.phone
    );
  }, [selectedPatient, transactions]);

  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPatientForm.name.trim().length < 2 || newPatientForm.phone.trim().length < 7) {
      setNewPatientError('Enter the patient full name and phone number.');
      return;
    }
    setSavingNewPatient(true);
    setNewPatientError('');
    try {
      const created = await remindwellApi.createPatient(newPatientForm);
      setPatients((prev) => [created, ...prev].sort((a, b) => a.name.localeCompare(b.name)));
      setNewPatientOpen(false);
      setNewPatientForm({ name: '', phone: '', email: '' });
      showToast(`Added patient ${created.name}`, 'success');
    } catch {
      setNewPatientError('Unable to create patient record.');
    } finally {
      setSavingNewPatient(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold tracking-tight text-slate-900">
            Patients
          </h1>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {filtered.length} of {patients.length} patient records
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => {
            setNewPatientError('');
            setNewPatientOpen(true);
          }}
          className="bg-gradient-to-r from-teal-700 to-emerald-700 hover:from-teal-800 hover:to-emerald-800 border-0"
        >
          <UserPlus className="h-4 w-4" />
          New patient
        </Button>
      </div>

      {/* Search & No-show filter */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 shadow-xs">
        <div className="sm:col-span-2 relative">
          <TextInput
            label="Search patients"
            placeholder="Name, phone number, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
          <Search
            className="h-4 w-4 text-slate-400 absolute left-3 top-[38px] pointer-events-none"
            aria-hidden="true"
          />
        </div>
        <SelectInput
          label="No-show rate"
          value={noShowFilter}
          onChange={(e) => setNoShowFilter(e.target.value as NoShowFilter)}
        >
          <option value="all">All patients</option>
          <option value="zero">0% no-shows</option>
          <option value="has_noshow">Has no-shows (&gt; 0%)</option>
          <option value="high_risk">High no-show rate (≥ 20%)</option>
        </SelectInput>
      </div>

      {/* Responsive List / Table */}
      {loading ? (
        <TableSkeleton rows={7} cols={6} />
      ) : error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 text-red-600 shrink-0" />
            <p className="text-sm text-red-800">{error}</p>
          </div>
          <Button size="sm" variant="secondary" onClick={loadPatients}>
            Retry
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-900">No patients found</p>
          <p className="text-xs text-slate-500">
            Adjust your search or no-show filter to see matching patients.
          </p>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setSearch('');
              setNoShowFilter('all');
            }}
          >
            Clear filters
          </Button>
        </div>
      ) : (
        <>
          {/* Mobile Touch List */}
          <div className="md:hidden divide-y divide-slate-200/90 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            {filtered.map((p) => {
              const rate = calcNoShowRate(p);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedPatient(p);
                    setNoteText('');
                    setNoteError('');
                  }}
                  className="w-full text-left px-4 py-3.5 flex items-center gap-3 hover:bg-slate-50 active:bg-slate-100/70 transition-colors cursor-pointer"
                >
                  <div className="h-10 w-10 rounded-full bg-slate-100 text-slate-700 font-semibold text-xs flex items-center justify-center shrink-0">
                    {initials(p.name)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{p.name}</p>
                    <p className="font-mono text-xs text-slate-500 truncate mt-0.5 tabular-nums">
                      {p.phone}
                    </p>
                    <p className="text-xs text-slate-500 mt-1 tabular-nums">
                      <span>{p.totalVisits} visits</span>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={
                          rate >= 20
                            ? 'text-red-700 font-semibold'
                            : p.noShowCount > 0
                            ? 'text-amber-700 font-medium'
                            : 'text-slate-500'
                        }
                      >
                        {p.noShowCount} no-shows ({rate}%)
                      </span>
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-300 shrink-0" />
                </button>
              );
            })}
          </div>

          {/* Desktop Data Table */}
          <div className="hidden md:block rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">Name</th>
                    <th className="py-3 px-4">Phone</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Last visit</th>
                    <th className="py-3 px-4 text-right">Total visits</th>
                    <th className="py-3 px-4 text-right">No-shows</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((p) => {
                    const rate = calcNoShowRate(p);
                    return (
                      <tr
                        key={p.id}
                        tabIndex={0}
                        onClick={() => {
                          setSelectedPatient(p);
                          setNoteText('');
                          setNoteError('');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedPatient(p);
                            setNoteText('');
                            setNoteError('');
                          }
                        }}
                        className="hover:bg-slate-50/90 cursor-pointer transition-colors focus-visible:outline-none focus-visible:bg-teal-50/50"
                      >
                        <td className="py-3.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <span className="h-7 w-7 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold inline-flex items-center justify-center shrink-0">
                              {initials(p.name)}
                            </span>
                            <span>{p.name}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                          {p.phone}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                          {p.email || '—'}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                          {p.lastVisitDate ? formatShortDate(p.lastVisitDate) : 'Never'}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-xs text-slate-900 tabular-nums">
                          {p.totalVisits}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                          <span
                            className={
                              rate >= 20
                                ? 'text-red-700 font-semibold'
                                : p.noShowCount > 0
                                ? 'text-amber-700 font-medium'
                                : 'text-slate-500'
                            }
                          >
                            {p.noShowCount} ({rate}%)
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Patient Detail Drawer */}
      <Drawer
        open={Boolean(selectedPatient)}
        onClose={() => setSelectedPatient(null)}
        title={selectedPatient?.name ?? ''}
        subtitle={
          selectedPatient
            ? `${selectedPatient.phone}${selectedPatient.email ? ` · ${selectedPatient.email}` : ''}`
            : undefined
        }
      >
        {selectedPatient && (
          <div className="space-y-6">
            {/* Quick contact & recall actions */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <a href={`tel:${selectedPatient.phone.replace(/\s+/g, '')}`}>
                <Button size="sm" variant="secondary" fullWidth>
                  <Phone className="h-3.5 w-3.5" />
                  Call
                </Button>
              </a>
              {selectedPatient.email && (
                <a href={`mailto:${selectedPatient.email}`}>
                  <Button size="sm" variant="secondary" fullWidth>
                    <Mail className="h-3.5 w-3.5" />
                    Email
                  </Button>
                </a>
              )}
              <Button
                size="sm"
                variant="secondary"
                fullWidth
                onClick={() =>
                  showToast(
                    `WhatsApp recall reminder queued for ${selectedPatient.name}`,
                    'success'
                  )
                }
              >
                <Send className="h-3.5 w-3.5" />
                Send recall
              </Button>
            </div>

            {calcNoShowRate(selectedPatient) >= 20 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-950 leading-relaxed">
                  High no-show history ({calcNoShowRate(selectedPatient)}%). Recommend collecting a
                  Dischub deposit (EcoCash / InnBucks) or placing a 2h confirmation call.
                </p>
              </div>
            )}

            {/* Compact numeric summary */}
            <div className="grid grid-cols-3 gap-3 border-y border-slate-200 py-4">
              <div>
                <p className="text-xs text-slate-500">Total visits</p>
                <p className="text-lg font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                  {selectedPatient.totalVisits}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">No-shows</p>
                <p className="text-lg font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                  {selectedPatient.noShowCount}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">No-show rate</p>
                <p className="text-lg font-bold text-slate-900 font-mono tabular-nums mt-0.5">
                  {calcNoShowRate(selectedPatient)}%
                </p>
              </div>
            </div>

            {/* Upcoming appointment */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-medium text-slate-500">Upcoming appointment</h3>
              {patientAppointments.upcoming.length === 0 ? (
                <p className="text-xs text-slate-400">No upcoming appointments scheduled.</p>
              ) : (
                <div className="space-y-2">
                  {patientAppointments.upcoming.map((apt) => (
                    <div
                      key={apt.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {apt.serviceName}
                        </p>
                        <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                          <Calendar className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {formatLongDate(apt.date)} ·{' '}
                            <span className="font-mono">{apt.startTime}</span>
                          </span>
                        </p>
                      </div>
                      <StatusPill status={apt.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Visit history */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-medium text-slate-500">Visit history</h3>
              {patientAppointments.history.length === 0 ? (
                <p className="text-xs text-slate-400">No prior appointments recorded.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                  {patientAppointments.history.map((apt) => (
                    <div
                      key={apt.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-900 truncate">
                          {apt.serviceName}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {formatShortDate(apt.date)} · {apt.providerName}
                        </p>
                      </div>
                      <StatusPill status={apt.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Dischub Payments History */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-medium text-slate-500">Dischub payment history</h3>
              {patientTransactions.length === 0 ? (
                <p className="text-xs text-slate-400">No Dischub transactions recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
                  {patientTransactions.map((tx) => (
                    <div
                      key={tx.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PaymentMethodLogo method={tx.method} size="sm" />
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-900 truncate">
                            {tx.serviceName}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500">
                            {tx.reference} · {DISCHUB_METHODS[tx.method].name}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums shrink-0">
                        {formatCurrency(tx.amountCents)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Notes + Add Note */}
            <div className="space-y-3 pt-2 border-t border-slate-200">
              <h3 className="text-xs font-medium text-slate-500">Reception & clinical notes</h3>

              <form onSubmit={handleAddNote} className="space-y-2.5">
                <TextareaInput
                  aria-label="Add a reception or clinical note"
                  placeholder="Add a reminder preference, deposit note, or clinical instruction..."
                  value={noteText}
                  onChange={(e) => {
                    setNoteText(e.target.value);
                    if (noteError) setNoteError('');
                  }}
                  error={noteError}
                />
                <div className="flex justify-end">
                  <Button type="submit" size="sm" variant="primary" loading={savingNote}>
                    <Plus className="h-3.5 w-3.5" />
                    Add note
                  </Button>
                </div>
              </form>

              {selectedPatient.notes.length === 0 ? (
                <p className="text-xs text-slate-400">No notes yet.</p>
              ) : (
                <div className="space-y-2.5 pt-1">
                  {selectedPatient.notes.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1"
                    >
                      <p className="text-xs text-slate-800 leading-relaxed">{n.content}</p>
                      <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                        {n.author} · {formatRelativeTimestamp(n.createdAt)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* New Patient Drawer */}
      <Drawer
        open={newPatientOpen}
        onClose={() => setNewPatientOpen(false)}
        title="Add new patient"
        subtitle="Create a patient profile for fast booking and WhatsApp reminders"
      >
        <form onSubmit={handleCreatePatient} className="space-y-4">
          <TextInput
            label="Full name"
            required
            placeholder="e.g. Tatenda Moyo"
            value={newPatientForm.name}
            onChange={(e) => setNewPatientForm((f) => ({ ...f, name: e.target.value }))}
          />
          <TextInput
            label="Mobile number (WhatsApp / SMS)"
            required
            placeholder="+263 77 000 0000"
            value={newPatientForm.phone}
            onChange={(e) => setNewPatientForm((f) => ({ ...f, phone: e.target.value }))}
          />
          <TextInput
            label="Email address (optional)"
            type="email"
            placeholder="patient@example.com"
            value={newPatientForm.email}
            onChange={(e) => setNewPatientForm((f) => ({ ...f, email: e.target.value }))}
          />
          {newPatientError && (
            <p role="alert" className="text-xs text-red-600 font-medium">
              {newPatientError}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setNewPatientOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={savingNewPatient}>
              <UserPlus className="h-4 w-4" />
              Create patient
            </Button>
          </div>
        </form>
      </Drawer>
    </div>
  );
}
