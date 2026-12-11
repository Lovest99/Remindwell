import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import { remindwellApi } from '../../packages/core/api-client/remindwell';
import type { Appointment, Patient } from '../../packages/core/schemas/remindwell';
import {
  formatLongDate,
  formatRelativeTimestamp,
  formatShortDate,
} from '../../packages/core/utils/format';
import {
  Button,
  Drawer,
  FlatCheck,
  SelectInput,
  StatusPill,
  TableSkeleton,
  TextareaInput,
  TextInput,
  useToast,
} from '../../packages/ui';
import { useWorkspace } from '../../shells/WorkspaceContext';
import { usePageMeta } from '../../packages/core/utils/seo';

export default function PatientsPage() {
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();
  const { branch, allUpcomingAppointments, refreshWorkspace, dataVersion } = useWorkspace();

  const [loading, setLoading] = useState(true);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '');
  const [noShowFilter, setNoShowFilter] = useState<string>(
    () => searchParams.get('filter') ?? 'all'
  );
  const [selected, setSelected] = useState<Patient | null>(null);
  const [patientVisits, setPatientVisits] = useState<Appointment[]>([]);
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const [suggestionHandled, setSuggestionHandled] = useState<
    Record<string, 'approved' | 'dismissed'>
  >({});

  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [adding, setAdding] = useState(false);

  usePageMeta({
    title: `Patients — ${branch?.name ?? 'Remindwell'}`,
    description: 'Patient directory, attendance reliability, notes, and reminder suggestions.',
    canonicalPath: '/app/patients',
  });

  useEffect(() => {
    const q = searchParams.get('q');
    const f = searchParams.get('filter');
    if (q !== null) setSearch(q);
    if (f) setNoShowFilter(f);
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    remindwellApi
      .getPatients()
      .then((res) => {
        if (active) setPatients(res.patients);
      })
      .catch(() => {
        if (active) showToast('Could not load patients.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dataVersion, showToast]);

  const openPatient = async (p: Patient) => {
    setSelected(p);
    setNoteText('');
    const res = await remindwellApi.getAppointments();
    setPatientVisits(res.appointments.filter((a) => a.patientId === p.id));
  };

  const filtered = useMemo(() => {
    return patients
      .filter((p) => {
        const rate = p.totalVisits > 0 ? (p.noShowCount / p.totalVisits) * 100 : 0;
        if (noShowFilter === 'noshow' && p.noShowCount === 0) return false;
        if (noShowFilter === 'high_risk' && rate < 25) return false;
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          return (
            p.name.toLowerCase().includes(q) ||
            p.phone.toLowerCase().includes(q) ||
            (p.email ?? '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.noShowCount - a.noShowCount || b.totalVisits - a.totalVisits);
  }, [patients, search, noShowFilter]);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || noteText.trim().length < 2) return;
    setSavingNote(true);
    try {
      const updated = await remindwellApi.addPatientNote(selected.id, noteText.trim());
      setPatients((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setSelected(updated);
      setNoteText('');
      showToast('Note added to patient record.', 'success');
    } catch {
      showToast('Could not save note.', 'error');
    } finally {
      setSavingNote(false);
    }
  };

  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newName.trim().length < 2 || newPhone.trim().length < 7) return;
    setAdding(true);
    try {
      const created = await remindwellApi.createPatient({
        name: newName.trim(),
        phone: newPhone.trim(),
        email: newEmail.trim() || undefined,
      });
      setPatients((prev) => [created, ...prev]);
      await refreshWorkspace();
      setAddOpen(false);
      setNewName('');
      setNewPhone('');
      setNewEmail('');
      showToast(`Added ${created.name}.`, 'success');
    } catch {
      showToast('Could not add patient.', 'error');
    } finally {
      setAdding(false);
    }
  };

  const upcomingForSelected = selected
    ? allUpcomingAppointments.find(
        (a) =>
          a.patientId === selected.id &&
          a.status !== 'cancelled' &&
          a.status !== 'no_show'
      )
    : undefined;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="font-mono tabular-nums text-[12px] text-[#78938C]">
            {filtered.length} patients
          </p>
          <h1 className="font-display text-[28px] sm:text-[36px] font-semibold leading-tight text-[#FAF8F5] mt-1">
            Patients
          </h1>
        </div>
        <Button
          variant="secondary"
          tone="dark"
          size="sm"
          onClick={() => setAddOpen(true)}
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add patient
        </Button>
      </div>

      {/* Search & filter */}
      <div className="rounded-[12px] border border-[#1E4039] bg-[#0C1E1B]/95 rw-specular-rim p-4 grid sm:grid-cols-3 gap-3">
        <TextInput
          label="Search patients"
          placeholder="Name, phone, or email"
          leftIcon={<Search className="w-4 h-4" aria-hidden="true" />}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          wrapperClassName="sm:col-span-2"
        />
        <SelectInput
          label="Attendance filter"
          value={noShowFilter}
          onChange={(e) => setNoShowFilter(e.target.value)}
          options={[
            { value: 'all', label: 'All patients' },
            { value: 'noshow', label: 'Any prior no-show' },
            { value: 'high_risk', label: 'High no-show rate (25%+)' },
          ]}
        />
      </div>

      {loading ? (
        <TableSkeleton rows={6} />
      ) : filtered.length === 0 ? (
        <div className="rounded-[12px] border border-[#1A3933] bg-[#0C1E1B] p-8 text-center">
          <p className="font-display text-[20px] text-[#FAF8F5]">No patients found.</p>
          <p className="text-[14px] text-[#78938C] mt-1">
            Adjust your search or add a new patient record.
          </p>
        </div>
      ) : (
        <>
          <div className="sm:hidden rounded-[12px] border border-[#1E4039] bg-[#0C1E1B]/95 rw-specular-rim divide-y divide-[#15302B] overflow-hidden">
            {filtered.map((p) => {
              const rate =
                p.totalVisits > 0
                  ? Math.round((p.noShowCount / p.totalVisits) * 100)
                  : 0;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => void openPatient(p)}
                  className="w-full text-left p-4 space-y-1.5 cursor-pointer hover:bg-[#122D28]/80 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[16px] font-semibold text-[#FAF8F5]">
                      {p.name}
                    </span>
                    <span
                      className={`font-mono tabular-nums text-[11px] px-2 py-0.5 rounded-[6px] border ${
                        p.noShowCount > 0
                          ? 'bg-[#381417] text-[#FCA5A5] border-[#602126]'
                          : 'bg-[#0D352D] text-[#A7F3D0] border-[#195346]'
                      }`}
                    >
                      {p.noShowCount} missed ({rate}%)
                    </span>
                  </div>
                  <div className="font-mono tabular-nums text-[13px] text-[#9DB5AF]">{p.phone}</div>
                  <div className="text-[12px] text-[#78938C]">
                    {p.totalVisits} visits · Last:{' '}
                    {p.lastVisitDate ? formatShortDate(p.lastVisitDate) : 'None yet'}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="hidden sm:block rounded-[12px] border border-[#1E4039] bg-[#0C1E1B]/95 rw-specular-rim overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1A3933] font-mono text-[11px] uppercase tracking-wider text-[#78938C]">
                  <th className="py-3 px-4 font-medium">Patient</th>
                  <th className="py-3 px-4 font-medium">Phone</th>
                  <th className="py-3 px-4 font-medium">Last visit</th>
                  <th className="py-3 px-4 font-medium">Total visits</th>
                  <th className="py-3 px-4 font-medium">No-show rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#15302B] text-[14px]">
                {filtered.map((p) => {
                  const rate =
                    p.totalVisits > 0
                      ? Math.round((p.noShowCount / p.totalVisits) * 100)
                      : 0;
                  return (
                    <tr
                      key={p.id}
                      onClick={() => void openPatient(p)}
                      className="hover:bg-[#102823] transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-[#FAF8F5]">{p.name}</div>
                        {p.email && (
                          <div className="text-[12px] text-[#78938C]">{p.email}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[13px] text-[#C5DAD5]">
                        {p.phone}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[13px] text-[#9DB5AF]">
                        {p.lastVisitDate ? formatShortDate(p.lastVisitDate) : '—'}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-[13px] text-[#FAF8F5]">
                        {p.totalVisits}
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`font-mono tabular-nums text-[12px] px-2 py-0.5 rounded-[6px] border ${
                            p.noShowCount > 0
                              ? 'bg-[#381417] text-[#FCA5A5] border-[#602126]'
                              : 'bg-[#0D352D] text-[#A7F3D0] border-[#195346]'
                          }`}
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
        </>
      )}

      {/* Patient Detail Drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name ?? ''}
        subtitle={selected ? `${selected.phone}${selected.email ? ` · ${selected.email}` : ''}` : undefined}
      >
        {selected && (
          <div className="space-y-5">
            {selected.noShowCount > 0 && suggestionHandled[selected.id] !== 'dismissed' && (
              <div className="rounded-[10px] border border-[#1E4A40] bg-[#0D2722] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#5EEAD4]">
                    Assistant suggestion
                  </span>
                  {suggestionHandled[selected.id] === 'approved' && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#A7F3D0]">
                      <FlatCheck size={11} strokeWidth={3} />
                      Scheduled
                    </span>
                  )}
                </div>
                <p className="text-[14px] font-semibold text-[#FAF8F5] leading-snug">
                  This patient has missed {selected.noShowCount} of{' '}
                  {Math.max(selected.totalVisits, selected.noShowCount)} visits — send a 2-hour WhatsApp reminder?
                </p>
                {suggestionHandled[selected.id] !== 'approved' ? (
                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      size="sm"
                      tone="dark"
                      variant="mint"
                      onClick={() => {
                        const pid = selected.id;
                        setSuggestionHandled((m) => ({ ...m, [pid]: 'approved' }));
                        showToast(
                          `2-hour reminder enabled for ${selected.name}.`,
                          'success',
                          {
                            onUndo: () =>
                              setSuggestionHandled((m) => {
                                const c = { ...m };
                                delete c[pid];
                                return c;
                              }),
                          }
                        );
                      }}
                    >
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      tone="dark"
                      variant="ghost"
                      onClick={() =>
                        setSuggestionHandled((m) => ({ ...m, [selected.id]: 'dismissed' }))
                      }
                    >
                      Dismiss
                    </Button>
                  </div>
                ) : (
                  <p className="text-[12px] text-[#9DB5AF]">
                    A 2-hour reminder will send before their next visit.
                  </p>
                )}
              </div>
            )}

            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#78938C] mb-2">
                Upcoming appointment
              </p>
              {upcomingForSelected ? (
                <div className="rounded-[10px] border border-[#1A3933] bg-[#071412] p-3.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono tabular-nums text-[13px] text-[#FAF8F5]">
                      {formatLongDate(upcomingForSelected.date)} · {upcomingForSelected.startTime}
                    </div>
                    <div className="text-[13px] text-[#9DB5AF] mt-0.5">
                      {upcomingForSelected.serviceName} · {upcomingForSelected.providerName}
                    </div>
                  </div>
                  <StatusPill status={upcomingForSelected.status} />
                </div>
              ) : (
                <p className="text-[13px] text-[#78938C]">No upcoming appointment booked.</p>
              )}
            </div>

            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#78938C] mb-2">
                Visit history ({patientVisits.length})
              </p>
              <div className="space-y-2">
                {patientVisits.slice(0, 6).map((v) => (
                  <div
                    key={v.id}
                    className="rounded-[8px] border border-[#1A3933] bg-[#071412] px-3.5 py-2.5 flex items-center justify-between gap-2 text-[13px]"
                  >
                    <div>
                      <div className="font-mono tabular-nums text-[12px] text-[#FAF8F5]">
                        {formatShortDate(v.date)} · {v.startTime}
                      </div>
                      <div className="text-[#78938C] text-[12px]">{v.serviceName}</div>
                    </div>
                    <StatusPill status={v.status} />
                  </div>
                ))}
              </div>
            </div>

            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#78938C] mb-2">
                Desk notes
              </p>
              <form onSubmit={handleAddNote} className="space-y-2.5">
                <TextareaInput
                  label="Add a desk note"
                  rows={2}
                  placeholder="e.g. Prefers morning slots before 10:00"
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                />
                <Button
                  type="submit"
                  size="sm"
                  tone="dark"
                  variant="primary"
                  loading={savingNote}
                  disabled={noteText.trim().length < 2}
                >
                  Save note
                </Button>
              </form>

              {selected.notes.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {selected.notes.map((n) => (
                    <li
                      key={n.id}
                      className="rounded-[8px] border border-[#1A3933] bg-[#071412] p-3 text-[13px]"
                    >
                      <p className="text-[#FAF8F5]">{n.content}</p>
                      <p className="font-mono text-[11px] text-[#78938C] mt-1">
                        {n.author} · {formatRelativeTimestamp(n.createdAt)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Add Patient Drawer */}
      <Drawer
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add patient"
        subtitle="Create a new patient record"
      >
        <form onSubmit={handleCreatePatient} className="space-y-4">
          <TextInput
            label="Full name"
            required
            placeholder="e.g. Farai Mupfumi"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <TextInput
            label="Mobile number"
            required
            type="tel"
            placeholder="+263 77 123 4567"
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
          />
          <TextInput
            label="Email (optional)"
            type="email"
            placeholder="patient@example.com"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
          />
          <Button type="submit" variant="mint" tone="dark" fullWidth loading={adding}>
            Save patient
          </Button>
        </form>
      </Drawer>
    </div>
  );
}
