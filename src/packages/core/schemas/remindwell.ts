import { z } from 'zod';

export const AppointmentStatusSchema = z.enum([
  'booked',
  'confirmed',
  'rescheduled',
  'cancelled',
  'no_show',
  'attended',
]);
export type AppointmentStatus = z.infer<typeof AppointmentStatusSchema>;

export const DayKeySchema = z.enum(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']);
export type DayKey = z.infer<typeof DayKeySchema>;

export const ReminderChannelSchema = z.enum(['whatsapp', 'sms', 'email']);
export type ReminderChannel = z.infer<typeof ReminderChannelSchema>;

export const ReminderStepKeySchema = z.enum(['24h', '2h', 'followup']);
export type ReminderStepKey = z.infer<typeof ReminderStepKeySchema>;

export const DischubPaymentMethodSchema = z.enum([
  'ecocash',
  'onemoney',
  'innbucks',
  'omari',
  'zimswitch',
  'visa',
  'mastercard',
]);
export type DischubPaymentMethod = z.infer<typeof DischubPaymentMethodSchema>;

export const TenantPlanSchema = z.enum(['starter', 'growth', 'enterprise']);
export type TenantPlan = z.infer<typeof TenantPlanSchema>;

export const TenantStatusSchema = z.enum(['active', 'trial', 'suspended']);
export type TenantStatus = z.infer<typeof TenantStatusSchema>;

export const PaymentStatusSchema = z.enum(['paid', 'pending', 'refunded', 'failed']);
export type PaymentStatus = z.infer<typeof PaymentStatusSchema>;

export const DischubConfigSchema = z.object({
  enabled: z.boolean(),
  mode: z.enum(['live', 'sandbox']),
  merchantId: z.string().min(3),
  merchantName: z.string().min(2),
  settlementCurrency: z.enum(['USD', 'ZiG']),
  settlementAccount: z.string().min(3),
  enabledMethods: z.array(DischubPaymentMethodSchema),
  autoCaptureDeposit: z.boolean(),
});
export type DischubConfig = z.infer<typeof DischubConfigSchema>;

export const DischubTransactionSchema = z.object({
  id: z.string(),
  tenantId: z.string(),
  reference: z.string(),
  appointmentId: z.string().optional(),
  appointmentRef: z.string().optional(),
  patientName: z.string(),
  patientPhone: z.string(),
  serviceName: z.string(),
  amountCents: z.number().int().min(0),
  gatewayFeeCents: z.number().int().min(0),
  currency: z.enum(['USD', 'ZiG']),
  method: DischubPaymentMethodSchema,
  status: PaymentStatusSchema,
  payerAccount: z.string(),
  createdAt: z.string(),
});
export type DischubTransaction = z.infer<typeof DischubTransactionSchema>;

export const BranchSchema = z.object({
  id: z.string(),
  orgName: z.string().min(2),
  name: z.string().min(2, 'Branch name is required'),
  slug: z
    .string()
    .min(2, 'Slug is required')
    .regex(/^[a-z0-9-]+$/, 'Lowercase letters, numbers, and hyphens only'),
  timezone: z.string().min(2),
  address: z.string().min(4, 'Address is required'),
  phone: z.string().min(6),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Valid hex color required'),
});
export type Branch = z.infer<typeof BranchSchema>;

export const TenantSchema = z.object({
  id: z.string(),
  orgName: z.string().min(2, 'Organization name is required'),
  slug: z
    .string()
    .min(2, 'Slug is required')
    .regex(/^[a-z0-9-]+$/, 'Lowercase letters, numbers, and hyphens only'),
  city: z.string().min(2),
  country: z.string().default('Zimbabwe'),
  ownerName: z.string().min(2),
  ownerEmail: z.string().email('Valid owner email is required'),
  plan: TenantPlanSchema,
  status: TenantStatusSchema,
  monthlyFeeCents: z.number().int().min(0),
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  branchCount: z.number().int().min(1),
  dischubEnabled: z.boolean(),
  createdAt: z.string(),
});
export type Tenant = z.infer<typeof TenantSchema>;

export const PlatformDischubPolicySchema = z.object({
  platformFeePct: z.number().min(0).max(10),
  defaultCurrency: z.enum(['USD', 'ZiG']),
  globalMethods: z.array(DischubPaymentMethodSchema),
  autoSettlementWindow: z.enum(['instant', 't_plus_1', 'weekly']),
  webhookEndpoint: z.string(),
});
export type PlatformDischubPolicy = z.infer<typeof PlatformDischubPolicySchema>;

export const ServiceSchema = z.object({
  id: z.string(),
  slug: z.string().min(2),
  name: z.string().min(2, 'Service name is required'),
  description: z.string().default(''),
  durationMinutes: z.number().int().min(15).max(240),
  priceCents: z.number().int().min(0),
  currency: z.string().default('USD'),
  providerIds: z.array(z.string()).min(1, 'Assign at least one provider'),
  requireDeposit: z.boolean().default(false),
  depositAmountCents: z.number().int().min(0).default(0),
  active: z.boolean().default(true),
});
export type Service = z.infer<typeof ServiceSchema>;

export const ProviderSchema = z.object({
  id: z.string(),
  name: z.string().min(2, 'Provider name is required'),
  role: z.string().min(2, 'Role or specialty is required'),
  initials: z.string().min(1).max(3),
  email: z.string().email('Valid email required'),
  avatarUrl: z.string().optional(),
  active: z.boolean().default(true),
});
export type Provider = z.infer<typeof ProviderSchema>;

export const TimeRangeSchema = z.object({
  start: z.string().regex(/^\d{2}:\d{2}$/),
  end: z.string().regex(/^\d{2}:\d{2}$/),
});
export type TimeRange = z.infer<typeof TimeRangeSchema>;

export const ProviderAvailabilitySchema = z.object({
  providerId: z.string(),
  weekly: z.record(DayKeySchema, z.array(TimeRangeSchema)),
});
export type ProviderAvailability = z.infer<typeof ProviderAvailabilitySchema>;

export const TimeOffSchema = z.object({
  id: z.string(),
  providerId: z.string().min(1, 'Select a provider'),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date required'),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'End date required'),
  reason: z.string().min(2, 'Reason is required'),
});
export type TimeOff = z.infer<typeof TimeOffSchema>;

export const ReminderStepSchema = z.object({
  key: ReminderStepKeySchema,
  label: z.string(),
  description: z.string(),
  enabled: z.boolean(),
  channelOrder: z.array(ReminderChannelSchema).length(3),
  templates: z.object({
    whatsapp: z.string().min(5),
    sms: z.string().min(5),
    email: z.string().min(5),
  }),
});
export type ReminderStep = z.infer<typeof ReminderStepSchema>;

export const TeamMemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().email('Valid email required'),
  role: z.enum(['admin', 'reception', 'provider']),
  status: z.enum(['active', 'invited']),
  invitedAt: z.string(),
});
export type TeamMember = z.infer<typeof TeamMemberSchema>;

export const CalendarConnectionSchema = z.object({
  connected: z.boolean(),
  provider: z.literal('google'),
  email: z.string().email().optional(),
  calendarName: z.string().optional(),
  lastSyncedAt: z.string().optional(),
});
export type CalendarConnection = z.infer<typeof CalendarConnectionSchema>;

export const PatientNoteSchema = z.object({
  id: z.string(),
  author: z.string(),
  content: z.string().min(2, 'Note cannot be empty'),
  createdAt: z.string(),
});
export type PatientNote = z.infer<typeof PatientNoteSchema>;

export const PatientSchema = z.object({
  id: z.string(),
  name: z.string().min(2),
  phone: z.string().min(7),
  email: z.string().email().optional().or(z.literal('')),
  lastVisitDate: z.string().nullable(),
  totalVisits: z.number().int().min(0),
  noShowCount: z.number().int().min(0),
  notes: z.array(PatientNoteSchema),
});
export type Patient = z.infer<typeof PatientSchema>;

export const AppointmentHistoryEntrySchema = z.object({
  id: z.string(),
  timestamp: z.string(),
  actor: z.string(),
  action: z.string(),
  detail: z.string(),
});
export type AppointmentHistoryEntry = z.infer<typeof AppointmentHistoryEntrySchema>;

export const AppointmentSchema = z.object({
  id: z.string(),
  refCode: z.string(),
  confirmToken: z.string(),
  branchId: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  patientId: z.string(),
  patientName: z.string(),
  patientPhone: z.string(),
  patientEmail: z.string().optional(),
  serviceId: z.string(),
  serviceName: z.string(),
  durationMinutes: z.number().int(),
  priceCents: z.number().int(),
  depositAmountCents: z.number().int().optional(),
  depositPaid: z.boolean().optional(),
  paymentMethod: DischubPaymentMethodSchema.optional(),
  providerId: z.string(),
  providerName: z.string(),
  status: AppointmentStatusSchema,
  history: z.array(AppointmentHistoryEntrySchema),
  createdAt: z.string(),
});
export type Appointment = z.infer<typeof AppointmentSchema>;

export interface TimeSlot {
  startTime: string;
  endTime: string;
  available: boolean;
  providerId: string;
  providerName: string;
}

export interface AlternativeSlot {
  date: string;
  startTime: string;
  endTime: string;
  providerId: string;
  providerName: string;
}

export const PublicBookingFormSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your full name'),
  phone: z
    .string()
    .trim()
    .min(7, 'Please enter a valid mobile number')
    .regex(/^[+\d\s()-]{7,20}$/, 'Enter digits, spaces, or + country code'),
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address')
    .optional()
    .or(z.literal('')),
});
export type PublicBookingFormValues = z.infer<typeof PublicBookingFormSchema>;

export interface PublicBookingRequest {
  branchSlug: string;
  serviceId: string;
  providerId: string;
  date: string;
  startTime: string;
  patientName: string;
  patientPhone: string;
  patientEmail?: string;
  paymentMethod?: DischubPaymentMethod;
  payerAccount?: string;
}

export interface PublicBookingResponse {
  appointment: Appointment;
  refCode: string;
  confirmToken: string;
  confirmUrl: string;
  requiresDeposit: boolean;
  depositAmountCents: number;
  dischubCheckoutRef?: string;
  transaction?: DischubTransaction;
}

export interface ConfirmTokenPayload {
  appointment: Appointment;
  branch: Branch;
  alternativeSlots: AlternativeSlot[];
}

export interface ReportsSummary {
  totalBookings: number;
  confirmationRate: number;
  noShowRate: number;
  estimatedRevenueRecoveredCents: number;
  deltaBookingsPct: number;
  deltaConfirmationPts: number;
  deltaNoShowPts: number;
}

export interface WeeklyReportPoint {
  week: string;
  bookings: number;
  confirmationRate: number;
  noShowRate: number;
  revenueRecovered: number;
}

export interface TopNoShowPatientRow {
  patientId: string;
  patientName: string;
  phone: string;
  noShowCount: number;
  totalVisits: number;
  noShowRate: number;
  estimatedLostCents: number;
}

export interface ProviderReportRow {
  providerId: string;
  providerName: string;
  role: string;
  totalBookings: number;
  confirmedCount: number;
  attendedCount: number;
  noShowCount: number;
  confirmationRate: number;
}

export interface ReportsData {
  startDate: string;
  endDate: string;
  summary: ReportsSummary;
  weekly: WeeklyReportPoint[];
  topNoShowPatients: TopNoShowPatientRow[];
  providerStats: ProviderReportRow[];
}

export interface SuperAdminOverview {
  tenants: Tenant[];
  activeTenantId: string;
  policy: PlatformDischubPolicy;
  metrics: {
    totalTenants: number;
    activeTenants: number;
    totalBranches: number;
    monthlyRecurringRevenueCents: number;
    totalPlatformBookings: number;
    dischubGmvCents: number;
    dischubFeesCents: number;
  };
  monthlyGrowth: Array<{
    month: string;
    tenants: number;
    bookings: number;
    dischubVolume: number;
  }>;
  recentTransactions: Array<DischubTransaction & { tenantName: string }>;
}
