import { jsPDF } from 'jspdf';
import type { DemoRequestInput } from '../api-client/remindwell';
import { formatCurrency, getTodayISO } from './format';
import {
  ARCHITECTURE_NODES,
  FRONT_DESK_SOP,
  MARKETING_METRICS,
  PRICING_MATRIX,
  STATUS_LIFECYCLE,
  type ClinicDocContext,
} from '../docs/systemDocsData';

// Brand palette RGB tuples matching Remindwell Obsidian Pine & Warm Cream
const COLORS = {
  pine: [7, 20, 18] as [number, number, number],
  pineCard: [12, 30, 27] as [number, number, number],
  teal: [15, 118, 110] as [number, number, number],
  mint: [94, 234, 212] as [number, number, number],
  mintSoft: [209, 250, 229] as [number, number, number],
  cream: [250, 247, 242] as [number, number, number],
  paperBorder: [228, 221, 208] as [number, number, number],
  ink: [11, 31, 28] as [number, number, number],
  muted: [70, 91, 86] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
};

class PdfLayoutWriter {
  doc: jsPDF;
  y = 20;
  readonly pageW = 210;
  readonly pageH = 297;
  readonly margin = 16;
  readonly contentW = 178; // 210 - 32
  readonly headerTitle: string;

  constructor(headerTitle: string) {
    this.doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    this.headerTitle = headerTitle;
  }

  ensureSpace(neededHeight: number): void {
    if (this.y + neededHeight > this.pageH - 18) {
      this.doc.addPage();
      this.y = 18;
      this.drawRunningHeader();
    }
  }

  drawRunningHeader(): void {
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(8);
    this.doc.setTextColor(...COLORS.muted);
    this.doc.text('REMINDWELL DOCUMENTATION', this.margin, 11);
    this.doc.text(this.headerTitle, this.pageW - this.margin, 11, { align: 'right' });
    this.doc.setDrawColor(...COLORS.paperBorder);
    this.doc.setLineWidth(0.25);
    this.doc.line(this.margin, 13.5, this.pageW - this.margin, 13.5);
    this.y = 21;
  }

  drawCoverBanner(params: {
    kicker: string;
    title: string;
    subtitle: string;
    metaLines: string[];
  }): void {
    // Deep Obsidian Pine editorial cover banner
    this.doc.setFillColor(...COLORS.pine);
    this.doc.rect(0, 0, this.pageW, 64, 'F');

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(8.5);
    this.doc.setTextColor(...COLORS.mint);
    this.doc.text(params.kicker.toUpperCase(), this.margin, 16);

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(21);
    this.doc.setTextColor(...COLORS.white);
    const titleLines = this.doc.splitTextToSize(params.title, this.contentW) as string[];
    this.doc.text(titleLines, this.margin, 25);

    const afterTitleY = 25 + titleLines.length * 8;
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(10.5);
    this.doc.setTextColor(185, 210, 204);
    const subLines = this.doc.splitTextToSize(params.subtitle, this.contentW) as string[];
    this.doc.text(subLines, this.margin, afterTitleY);

    // Cream meta strip below cover banner
    this.doc.setFillColor(...COLORS.cream);
    this.doc.rect(0, 64, this.pageW, 18, 'F');
    this.doc.setDrawColor(...COLORS.paperBorder);
    this.doc.line(0, 82, this.pageW, 82);

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(8.5);
    this.doc.setTextColor(...COLORS.ink);
    this.doc.text(params.metaLines.join('   ·   '), this.margin, 75);

    this.y = 92;
  }

  drawSectionTitle(indexLabel: string, title: string): void {
    this.ensureSpace(16);
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(8.5);
    this.doc.setTextColor(...COLORS.teal);
    this.doc.text(indexLabel.toUpperCase(), this.margin, this.y);
    this.y += 5;

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(14);
    this.doc.setTextColor(...COLORS.ink);
    this.doc.text(title, this.margin, this.y);
    this.y += 3;

    this.doc.setDrawColor(...COLORS.paperBorder);
    this.doc.setLineWidth(0.3);
    this.doc.line(this.margin, this.y, this.pageW - this.margin, this.y);
    this.y += 6;
  }

  drawSubheading(text: string): void {
    this.ensureSpace(10);
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(11);
    this.doc.setTextColor(...COLORS.ink);
    this.doc.text(text, this.margin, this.y);
    this.y += 5.5;
  }

  drawParagraph(text: string, fontSize = 9.8, color = COLORS.muted): void {
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(fontSize);
    this.doc.setTextColor(...color);
    const lines = this.doc.splitTextToSize(text, this.contentW) as string[];
    const needed = lines.length * (fontSize * 0.44) + 3;
    this.ensureSpace(needed);
    this.doc.text(lines, this.margin, this.y);
    this.y += needed;
  }

  drawBulletList(items: string[], fontSize = 9.5): void {
    for (const item of items) {
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(fontSize);
      const lines = this.doc.splitTextToSize(item, this.contentW - 6) as string[];
      const blockH = lines.length * 4.3 + 2;
      this.ensureSpace(blockH);

      this.doc.setFillColor(...COLORS.teal);
      this.doc.rect(this.margin + 1, this.y - 2.2, 1.6, 1.6, 'F');
      this.doc.setTextColor(...COLORS.ink);
      this.doc.text(lines, this.margin + 5.5, this.y);
      this.y += blockH;
    }
    this.y += 2;
  }

  drawCallout(title: string, body: string): void {
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(9.4);
    const bodyLines = this.doc.splitTextToSize(body, this.contentW - 10) as string[];
    const boxH = 12 + bodyLines.length * 4.3;
    this.ensureSpace(boxH + 4);

    this.doc.setFillColor(...COLORS.cream);
    this.doc.setDrawColor(...COLORS.paperBorder);
    this.doc.setLineWidth(0.3);
    this.doc.roundedRect(this.margin, this.y, this.contentW, boxH, 2, 2, 'FD');

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(9.5);
    this.doc.setTextColor(...COLORS.teal);
    this.doc.text(title, this.margin + 5, this.y + 6.5);

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(9.4);
    this.doc.setTextColor(...COLORS.ink);
    this.doc.text(bodyLines, this.margin + 5, this.y + 11.5);

    this.y += boxH + 5;
  }

  drawMetricStrip(metrics: Array<{ value: string; label: string }>): void {
    const colW = this.contentW / metrics.length;
    const boxH = 22;
    this.ensureSpace(boxH + 5);

    this.doc.setFillColor(...COLORS.pine);
    this.doc.roundedRect(this.margin, this.y, this.contentW, boxH, 2, 2, 'F');

    metrics.forEach((m, idx) => {
      const x = this.margin + idx * colW + 4;
      if (idx > 0) {
        this.doc.setDrawColor(26, 57, 51);
        this.doc.line(this.margin + idx * colW, this.y + 3, this.margin + idx * colW, this.y + boxH - 3);
      }
      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(13);
      this.doc.setTextColor(...COLORS.mint);
      this.doc.text(m.value, x, this.y + 9.5);

      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(7.6);
      this.doc.setTextColor(210, 224, 220);
      const labelLines = this.doc.splitTextToSize(m.label, colW - 7) as string[];
      this.doc.text(labelLines, x, this.y + 15);
    });

    this.y += boxH + 6;
  }

  drawTable(headers: string[], rows: string[][], colRatios?: number[]): void {
    const ratios =
      colRatios && colRatios.length === headers.length
        ? colRatios
        : headers.map(() => 1 / headers.length);
    const colWidths = ratios.map((r) => r * this.contentW);

    const drawHeaderRow = () => {
      this.ensureSpace(14);
      this.doc.setFillColor(...COLORS.pine);
      this.doc.rect(this.margin, this.y, this.contentW, 8, 'F');
      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(8.2);
      this.doc.setTextColor(...COLORS.mintSoft);
      let x = this.margin + 2.5;
      headers.forEach((h, idx) => {
        this.doc.text(h.toUpperCase(), x, this.y + 5.3);
        x += colWidths[idx];
      });
      this.y += 8;
    };

    drawHeaderRow();

    rows.forEach((row, rowIdx) => {
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(8.8);
      const wrappedCells = row.map((cell, idx) =>
        this.doc.splitTextToSize(cell, Math.max(16, colWidths[idx] - 5)) as string[]
      );
      const maxLines = Math.max(1, ...wrappedCells.map((c) => c.length));
      const rowH = Math.max(7.5, maxLines * 4.1 + 3.5);

      if (this.y + rowH > this.pageH - 18) {
        this.doc.addPage();
        this.y = 18;
        this.drawRunningHeader();
        drawHeaderRow();
      }

      if (rowIdx % 2 === 1) {
        this.doc.setFillColor(...COLORS.cream);
        this.doc.rect(this.margin, this.y, this.contentW, rowH, 'F');
      }
      this.doc.setDrawColor(...COLORS.paperBorder);
      this.doc.setLineWidth(0.2);
      this.doc.line(this.margin, this.y + rowH, this.pageW - this.margin, this.y + rowH);

      this.doc.setTextColor(...COLORS.ink);
      let x = this.margin + 2.5;
      wrappedCells.forEach((lines, idx) => {
        this.doc.text(lines, x, this.y + 4.8);
        x += colWidths[idx];
      });
      this.y += rowH;
    });

    this.y += 5;
  }

  save(filename: string): void {
    const totalPages = this.doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      this.doc.setPage(i);
      this.doc.setDrawColor(...COLORS.paperBorder);
      this.doc.setLineWidth(0.2);
      this.doc.line(this.margin, this.pageH - 13, this.pageW - this.margin, this.pageH - 13);
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(8);
      this.doc.setTextColor(...COLORS.muted);
      this.doc.text(
        'Remindwell Clinic Scheduling · 42 King George Road, Avondale, Harare · hello@remindwell.co.zw',
        this.margin,
        this.pageH - 8
      );
      this.doc.text(`Page ${i} of ${totalPages}`, this.pageW - this.margin, this.pageH - 8, {
        align: 'right',
      });
    }
    this.doc.save(filename);
  }
}

export function downloadSystemManualPdf(ctx: ClinicDocContext): void {
  const writer = new PdfLayoutWriter(`${ctx.branch.name} — System Documentation`);
  const bookingUrl = `${ctx.origin}/book/${ctx.branch.slug}`;
  const today = getTodayISO();

  writer.drawCoverBanner({
    kicker: 'Complete System Documentation & Technical Manual',
    title: `${ctx.branch.name} · Remindwell Architecture`,
    subtitle:
      'End-to-end reference covering three-surface topology, multi-tenant isolation, WhatsApp & SMS confirmation cadences, Dischub local deposits, and API endpoints.',
    metaLines: [
      `Branch slug: ${ctx.branch.slug}`,
      `Timezone: ${ctx.branch.timezone}`,
      `Generated: ${today}`,
    ],
  });

  writer.drawSectionTitle('Section 01', 'Three-Surface System Architecture');
  writer.drawParagraph(
    'Remindwell runs on a unified Express + React architecture separating public lead/marketing pages, the multi-tenant clinic desk workspace, and lightweight 3G-ready patient portals. Every branch resolves strictly via tenant context or explicit public booking slug.'
  );

  writer.drawTable(
    ['Surface / Node', 'Route', 'Target SLA', 'Operational Responsibility'],
    ARCHITECTURE_NODES.map((node) => [
      node.label,
      node.route,
      node.sla,
      `${node.summary} Key controls: ${node.controls.join('; ')}.`,
    ]),
    [0.22, 0.2, 0.18, 0.4]
  );

  writer.drawSectionTitle('Section 02', 'Configured Clinic Catalog & Providers');
  writer.drawParagraph(
    `Public patients book online at ${bookingUrl}. Below is the live service, deposit, and clinician roster active for ${ctx.branch.name}.`
  );

  writer.drawTable(
    ['Service Name', 'Duration', 'Fee', 'Deposit Rule', 'Assigned Clinicians'],
    ctx.services.map((s) => [
      s.name,
      `${s.durationMinutes} min`,
      formatCurrency(s.priceCents),
      s.requireDeposit ? `${formatCurrency(s.depositAmountCents)} via Dischub` : 'Optional / None',
      `${s.providerIds.length} clinician(s)`,
    ]),
    [0.28, 0.12, 0.14, 0.24, 0.22]
  );

  writer.drawTable(
    ['Clinician', 'Role / Specialty', 'Clinic Email', 'Status'],
    ctx.providers.map((p) => [p.name, p.role, p.email, p.active ? 'Active' : 'Inactive']),
    [0.28, 0.28, 0.3, 0.14]
  );

  writer.drawSectionTitle('Section 03', 'Automated Confirmation & Fallback Cadence');
  writer.drawParagraph(
    'Every appointment scheduled online or from reception enters the automated reminder engine. If a WhatsApp message is undelivered or unread within 20 minutes, Remindwell escalates along the configured channel sequence (WhatsApp -> SMS -> Email).'
  );

  writer.drawTable(
    ['Stage', 'Active', 'Channel Sequence', 'WhatsApp Message Template'],
    ctx.reminders.map((r) => [
      r.label,
      r.enabled ? 'Enabled' : 'Paused',
      r.channelOrder.map((c) => c.toUpperCase()).join(' > '),
      r.templates.whatsapp,
    ]),
    [0.18, 0.12, 0.25, 0.45]
  );

  writer.drawSectionTitle('Section 04', 'Dischub Local Settlement & Multi-Tenant Security');
  const enabledRails = ctx.dischub?.enabledMethods.length
    ? ctx.dischub.enabledMethods.map((m) => m.toUpperCase()).join(', ')
    : 'None enabled';

  writer.drawCallout(
    `Dischub Merchant Configuration (${ctx.dischub?.merchantId ?? 'Unconfigured'})`,
    `Settlement currency: ${ctx.dischub?.settlementCurrency ?? 'USD'} · Destination account: ${
      ctx.dischub?.settlementAccount ?? 'Not configured'
    } · Active rails: ${enabledRails}. Deposits map directly to the appointment Ref code and support one-click reversal on timely cancellations.`
  );

  writer.drawBulletList([
    'Strict tenant isolation: Every /api/workspace/* mutation resolves a signed HMAC-SHA256 handshake token and explicit X-Remindwell-Tenant header.',
    'Public 404 isolation: Guessing another clinic’s branch slug on /book/:slug or confirmation token on /c/:token returns HTTP 404 without cross-clinic leakage.',
    'Full audit trail: Every confirmation tap, reschedule, refund, and reception status change appends an immutable timestamped entry to the appointment history.',
    '3G & offline resilience: Booking forms keep inputs safe across transient drops, and SMS fallback ensures basic handsets confirm reliably.',
  ]);

  writer.drawSectionTitle('Section 05', 'REST API Quick Reference');
  writer.drawTable(
    ['Method', 'Endpoint Path', 'Purpose'],
    [
      ['POST', '/api/handshake', 'Issue signed tenant workspace session token'],
      ['GET', `/api/public/branches/${ctx.branch.slug}`, 'Read branch profile, active services & providers'],
      [
        'GET',
        `/api/public/branches/${ctx.branch.slug}/slots?date=${today}`,
        'Compute live available slots excluding bookings & time off',
      ],
      ['POST', '/api/public/book', 'Create appointment, confirm token & optional Dischub charge'],
      ['GET', '/api/workspace/today', 'Load today timeline and backfill-ready open slots'],
      ['PATCH', '/api/workspace/appointments/:id/status', 'Update visit status & append patient metrics'],
      ['POST', '/api/public/demo-request', 'Persist prospective clinic walkthrough booking'],
    ],
    [0.14, 0.42, 0.44]
  );

  writer.save(`remindwell-system-documentation-${ctx.branch.slug}.pdf`);
}

export function downloadClinicOpsManualPdf(ctx: ClinicDocContext): void {
  const writer = new PdfLayoutWriter(`${ctx.branch.name} — Reception Operations Manual`);
  const today = getTodayISO();

  writer.drawCoverBanner({
    kicker: 'Front-Desk Standard Operating Procedure (SOP)',
    title: `${ctx.branch.name} · Clinic Desk Playbook`,
    subtitle:
      'Step-by-step daily handbook for receptionists, nurses, and practice managers running morning triage, check-ins, waitlist backfill, and Dischub cash-up.',
    metaLines: [
      `Location: ${ctx.branch.address}`,
      `Desk phone: ${ctx.branch.phone}`,
      `Effective: ${today}`,
    ],
  });

  writer.drawSectionTitle('Part 01', 'Daily Desk Rhythm (07:50 to 17:00)');
  FRONT_DESK_SOP.forEach((win) => {
    writer.drawSubheading(`${win.time} — ${win.title} (${win.owner})`);
    writer.drawParagraph(win.objective, 9.5, COLORS.teal);
    writer.drawBulletList(win.steps, 9.2);
  });

  writer.drawSectionTitle('Part 02', 'Appointment Status Lifecycle & Rules');
  writer.drawTable(
    ['Status', 'Operational Meaning', 'Automation Trigger', 'Backfill'],
    Object.values(STATUS_LIFECYCLE).map((st) => [
      st.label,
      st.meaning,
      st.patientNotice,
      st.backfillTriggered ? 'Opens slot' : 'Holds chair',
    ]),
    [0.15, 0.35, 0.35, 0.15]
  );

  writer.drawSectionTitle('Part 03', 'Command Palette (⌘K) & Quick Shortcuts');
  writer.drawCallout(
    'Natural Language Actions on Reception Keyboard',
    'Press ⌘K (Mac) or Ctrl+K (Windows) anywhere in /app. Try commands such as: "who hasn’t confirmed", "move Mrs Moyo to Thursday 2pm", "open backfill slots", or "jump to local deposits". Every suggested action displays a one-tap confirmation before changing data.'
  );

  writer.drawSectionTitle('Part 04', 'Go-Live & Daily Verification Checklist');
  writer.drawBulletList([
    `Booking link verified: ${ctx.origin}/book/${ctx.branch.slug}`,
    `Active services published (${ctx.services.length}) with clear durations and USD deposit rules.`,
    `Clinicians active (${ctx.providers.length}): ${ctx.providers.map((p) => p.name).join(', ')}.`,
    'Tomorrow unconfirmed queue cleared at 16:40 before reception close.',
    'Dischub payment receipts reconciled against booked appointments at 17:00 cash-up.',
  ]);

  writer.save(`remindwell-reception-ops-manual-${ctx.branch.slug}.pdf`);
}

export function downloadMarketingBrochurePdf(ctx?: Partial<ClinicDocContext>): void {
  const clinicTitle = ctx?.branch?.name
    ? `Prepared for ${ctx.branch.name}`
    : 'Medical, Dental & Specialist Practices across Southern Africa';
  const writer = new PdfLayoutWriter('Remindwell Clinic Growth & ROI Brochure');

  writer.drawCoverBanner({
    kicker: 'Clinic Growth & No-Show Reduction Playbook',
    title: 'Every clinic chair filled, confirmed, and paid before arrival.',
    subtitle:
      'How modern Zimbabwe practices cut missed appointments by 64%, automate WhatsApp & SMS confirmations, and collect EcoCash or InnBucks deposits before patients arrive.',
    metaLines: [clinicTitle, 'Harare & Bulawayo Benchmarks', 'hello@remindwell.co.zw'],
  });

  writer.drawMetricStrip(
    MARKETING_METRICS.map((m) => ({
      value: m.value,
      label: `${m.label}`,
    }))
  );

  writer.drawSectionTitle('01. The Cost of Empty Chairs', 'Why reception chasing breaks down');
  writer.drawParagraph(
    'In a busy 4-clinician practice, even 8 missed visits a week at an average consultation fee of $55 represents $1,760 in lost monthly revenue — over $21,000 a year in idle room time, sterile pack waste, and late-afternoon reception calls.'
  );
  writer.drawCallout(
    'Sample 4-Chair Clinic ROI Calculation (60-Day Measured Average)',
    'Baseline: 10 no-shows/week ($550/wk lost). With Remindwell 24h/2h WhatsApp + SMS fallback + $20 EcoCash deposits on 45-minute procedures + automatic waitlist backfill: no-shows drop to 3/week and 75% of cancellations fill within 15 minutes — recovering ~$1,530/month ($18,400/year) against a $119/month Growth plan.'
  );

  writer.drawSectionTitle('02. Three Quiet Workflows', 'Designed for 07:50 desks and 3G mobile networks');
  writer.drawBulletList([
    '01. Morning Triage & Assistant Queue: Instead of hunting across five tabs, reception approves tomorrow’s unconfirmed reminder batch and matched waitlist backfills in 30 seconds.',
    '02. One-Tap Patient Confirmation (/c/token): Patients tap Yes in WhatsApp or SMS with zero apps, passwords, or portals. Need to reschedule? Three open slots appear immediately.',
    '03. Dischub Local Deposit Rails: Collect refundable deposits on EcoCash, InnBucks, OneMoney, O’mari, ZimSwitch, Visa, and Mastercard, settled straight into your branch USD or ZiG account.',
  ]);

  writer.drawSectionTitle('03. Plans & Capabilities', 'Transparent pricing per clinic');
  writer.drawTable(
    ['Plan', 'Pricing', 'Included Scope', 'Local Deposits & Support'],
    PRICING_MATRIX.map((p) => [
      `${p.plan}\n(${p.audience})`,
      `${p.annual}\n${p.monthly} monthly`,
      `${p.branches} · ${p.clinicians}`,
      `${p.rails} · ${p.support}`,
    ]),
    [0.24, 0.22, 0.24, 0.3]
  );

  writer.drawSectionTitle('04. 7-Day Clinic Onboarding Plan', 'Live in under a week');
  writer.drawTable(
    ['Milestone', 'Activity', 'Time Required'],
    [
      ['Day 1', '15-minute walkthrough · Import clinicians, rooms & weekly schedule rules', '15 min'],
      ['Day 2', 'Configure services, optional Dischub deposit amounts & custom WhatsApp templates', '20 min'],
      ['Day 3–4', 'Publish your /book/[branch-slug] link on WhatsApp Business profile & front desk', '10 min'],
      ['Day 5–7', 'Front desk runs morning triage + live waitlist backfill with our Harare support lead', '30 min'],
    ],
    [0.16, 0.68, 0.16]
  );

  writer.drawCallout(
    'Book a 15-Minute Clinic Walkthrough',
    'See your real clinic hours and WhatsApp confirmation wording running live in 15 minutes. Reserve a slot online at /demo or contact hello@remindwell.co.zw · 42 King George Road, Avondale, Harare.'
  );

  writer.save('remindwell-marketing-roi-brochure.pdf');
}

export function downloadPatientCounterPosterPdf(ctx: ClinicDocContext): void {
  const writer = new PdfLayoutWriter(`${ctx.branch.name} — Patient Counter Sheet`);
  const bookingUrl = `${ctx.origin}/book/${ctx.branch.slug}`;
  const enabledRails = ctx.dischub?.enabledMethods.length
    ? ctx.dischub.enabledMethods.map((m) => m.toUpperCase()).join(' · ')
    : 'EcoCash · InnBucks · ZimSwitch · Visa';

  writer.drawCoverBanner({
    kicker: 'Patient Online Booking Counter Poster',
    title: `Book your next visit at ${ctx.branch.name}`,
    subtitle: 'Skip the phone queue. Pick your clinician, choose a time slot in 25 seconds, and receive instant WhatsApp confirmation.',
    metaLines: [ctx.branch.address, ctx.branch.phone, ctx.branch.timezone],
  });

  writer.drawCallout(
    'Direct Patient Booking Link (Works on Any Phone Browser)',
    `${bookingUrl}   —   Save this link in WhatsApp or scan at reception. Zero app downloads or passwords required.`
  );

  writer.drawSectionTitle('How Online Booking Works', 'Three quick steps');
  writer.drawBulletList([
    `Step 1: Open ${bookingUrl} on your mobile phone.`,
    'Step 2: Choose your treatment and preferred clinician or any available room.',
    'Step 3: Pick an open day & time slot, confirm your mobile number, and settle an optional booking deposit.',
  ]);

  writer.drawSectionTitle('Available Clinic Services', 'Transparent fees & deposit policy');
  writer.drawTable(
    ['Treatment / Visit', 'Length', 'Standard Fee', 'Booking Deposit'],
    ctx.services.map((s) => [
      s.name,
      `${s.durationMinutes} mins`,
      formatCurrency(s.priceCents),
      s.requireDeposit ? `${formatCurrency(s.depositAmountCents)} deposit` : 'Pay at clinic',
    ]),
    [0.4, 0.16, 0.2, 0.24]
  );

  writer.drawCallout(
    'Accepted Local Deposit & Card Methods via Dischub',
    enabledRails
  );

  writer.save(`remindwell-patient-counter-poster-${ctx.branch.slug}.pdf`);
}

export function downloadDemoBriefPdf(request: DemoRequestInput & { refCode: string }): void {
  const writer = new PdfLayoutWriter(`Demo Brief ${request.refCode} — ${request.clinicName}`);
  const formatLabel =
    request.meetingFormat === 'whatsapp_video'
      ? 'WhatsApp Video Call'
      : request.meetingFormat === 'onsite_harare'
      ? 'In-person Walkthrough (Harare)'
      : 'Google Meet / Browser Video';

  writer.drawCoverBanner({
    kicker: `Confirmed Demo Request · Reference ${request.refCode}`,
    title: `15-Minute Clinic Walkthrough for ${request.clinicName}`,
    subtitle:
      'Prepared agenda, personalized deployment plan, and clinical ROI expectations ahead of your live Remindwell session.',
    metaLines: [
      `Contact: ${request.contactName}`,
      request.preferredDate && request.preferredTime
        ? `Slot: ${request.preferredDate} at ${request.preferredTime} CAT`
        : 'Slot confirmation within 2 working hours',
      `Format: ${formatLabel}`,
    ],
  });

  writer.drawSectionTitle('01', 'Clinic Request Summary');
  writer.drawTable(
    ['Field', 'Submitted Value'],
    [
      ['Reference Code', request.refCode],
      ['Clinic / Organization', request.clinicName],
      ['Primary Contact', `${request.contactName}${request.role ? ` (${request.role})` : ''}`],
      ['WhatsApp / Phone', request.phone],
      ['Work Email', request.email],
      ['Practice Size', `${request.clinicians} clinicians · ${request.branches || '1 branch'}`],
      ['Practice Specialty', request.clinicType || 'Medical & Dental Practice'],
      ['Target Plan', request.plan.toUpperCase()],
      ['Current Setup', request.currentSystem || 'Standard desk register / calendar'],
      [
        'Top Priorities',
        request.priorities?.length
          ? request.priorities.join(', ')
          : 'WhatsApp confirmations & no-show reduction',
      ],
    ],
    [0.32, 0.68]
  );

  writer.drawSectionTitle('02', 'Your 15-Minute Walkthrough Agenda');
  writer.drawBulletList([
    'Minutes 00–04: Live import of one clinician’s hours and room availability rules.',
    'Minutes 04–09: Send a real 24-hour WhatsApp confirmation link to your phone and test one-tap confirmation + reschedule.',
    'Minutes 09–12: Review automatic waitlist backfill and Dischub EcoCash / InnBucks deposit reconciliation.',
    'Minutes 12–15: Go-live timeline and CSV migration plan tailored to your front desk.',
  ]);

  writer.drawMetricStrip(
    MARKETING_METRICS.map((m) => ({ value: m.value, label: m.label }))
  );

  if (request.notes) {
    writer.drawCallout('Additional Notes for Onboarding Lead', request.notes);
  }

  writer.save(`remindwell-demo-brief-${request.refCode.toLowerCase()}.pdf`);
}
