import type { Appointment, Branch } from '../schemas/remindwell';

function toICSDateTime(dateISO: string, hhmm: string): string {
  const cleanDate = dateISO.replace(/-/g, '');
  const cleanTime = hhmm.replace(/:/g, '') + '00';
  return `${cleanDate}T${cleanTime}`;
}

function escapeICS(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

export function downloadAppointmentICS(appointment: Appointment, branch: Branch): void {
  const uid = `${appointment.id}@remindwell.app`;
  const nowStamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
  const start = toICSDateTime(appointment.date, appointment.startTime);
  const end = toICSDateTime(appointment.date, appointment.endTime);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Remindwell//Clinic Booking//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${nowStamp}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${escapeICS(`${appointment.serviceName} — ${branch.name}`)}`,
    `DESCRIPTION:${escapeICS(
      `Provider: ${appointment.providerName}\nReference: ${appointment.refCode}\nManage booking: ${window.location.origin}/c/${appointment.confirmToken}`
    )}`,
    `LOCATION:${escapeICS(`${branch.name}, ${branch.address}`)}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n')], {
    type: 'text/calendar;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `appointment-${appointment.refCode.toLowerCase()}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadAppointmentsCSV(appointments: Appointment[], filename = 'appointments.csv'): void {
  const headers = [
    'Reference',
    'Date',
    'Start Time',
    'End Time',
    'Patient',
    'Phone',
    'Email',
    'Service',
    'Provider',
    'Status',
    'Price (USD)',
  ];

  const escapeCSV = (val: string | number | undefined) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = appointments.map((a) => [
    a.refCode,
    a.date,
    a.startTime,
    a.endTime,
    a.patientName,
    a.patientPhone,
    a.patientEmail ?? '',
    a.serviceName,
    a.providerName,
    a.status,
    (a.priceCents / 100).toFixed(2),
  ]);

  const csvContent = [
    headers.map(escapeCSV).join(','),
    ...rows.map((row) => row.map(escapeCSV).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadDemoICS(params: {
  refCode: string;
  clinicName: string;
  contactName: string;
  dateISO: string;
  startTime: string;
  meetingFormat: string;
}): void {
  const [hStr, mStr] = params.startTime.split(':');
  const startMin = Number(hStr) * 60 + Number(mStr);
  const endMin = startMin + 15;
  const endH = String(Math.floor(endMin / 60)).padStart(2, '0');
  const endM = String(endMin % 60).padStart(2, '0');
  const endTime = `${endH}:${endM}`;

  const nowStamp = new Date()
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
  const start = toICSDateTime(params.dateISO, params.startTime);
  const end = toICSDateTime(params.dateISO, endTime);

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Remindwell//Clinic Demo//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${params.refCode}@remindwell.co.zw`,
    `DTSTAMP:${nowStamp}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${escapeICS(`Remindwell 15-Min Walkthrough — ${params.clinicName}`)}`,
    `DESCRIPTION:${escapeICS(
      `Reference: ${params.refCode}\nHost: Remindwell Onboarding Desk (hello@remindwell.co.zw)\nAttendee: ${params.contactName}\nFormat: ${params.meetingFormat}\nAgenda: Branch hours import, live WhatsApp confirmation test, and Dischub deposit setup.`
    )}`,
    `LOCATION:${escapeICS(params.meetingFormat)}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n')], {
    type: 'text/calendar;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `remindwell-demo-${params.refCode.toLowerCase()}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

