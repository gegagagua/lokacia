import { z } from 'zod';
import { phoneSchema, uuidSchema } from './common';

/**
 * Booking platform: a business ("place") has one public link, services, bookable resources (people, courts, rooms)
 * and bookings. Times are stored in UTC and shown in Tbilisi time, which is UTC+4 all year (no DST).
 */

export const PLACE_CATEGORIES = [
  'salon',
  'barber',
  'internet_cafe',
  'cottage',
  'sport',
  'rental',
  'studio',
  'medical',
  'auto',
  'education',
  'other',
] as const;
export type PlaceCategory = (typeof PLACE_CATEGORIES)[number];

export const PLACE_PLANS = ['free', 'standard', 'business'] as const;
export type PlacePlan = (typeof PLACE_PLANS)[number];

/** Single source for limits and prices: API enforcement, pricing section and admin all read this. */
export const PLACE_PLAN_INFO: Record<
  PlacePlan,
  { priceMinor: number; smsPerMonth: number; maxResources: number; booking: boolean }
> = {
  free: { priceMinor: 0, smsPerMonth: 0, maxResources: 1, booking: false },
  standard: { priceMinor: 3900, smsPerMonth: 200, maxResources: 5, booking: true },
  business: { priceMinor: 7900, smsPerMonth: 600, maxResources: 60, booking: true },
};
export const TRIAL_DAYS = 14;
export const TRIAL_SMS = 50;
export const TRIAL_MAX_RESOURCES = 60;
/** Paid in advance, no automatic renewal. */
export const PLAN_MONTHS = [1, 3, 12] as const;

/**
 * fixed: one visit of `durationMin`. hourly: the client picks how many units of `durationMin` (PC, court, quad bike).
 * daily: whole private houses by the night, between a check-in and a check-out hour.
 */
export const SERVICE_MODES = ['fixed', 'hourly', 'daily'] as const;
export type ServiceMode = (typeof SERVICE_MODES)[number];
export const MAX_UNITS = 30;
/** One visitor can take several PCs at once. */
export const MAX_SEATS = 10;

export const BOOKING_STATUSES = ['confirmed', 'done', 'no_show', 'cancelled'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];
export const PLACE_SMS_KINDS = ['confirm', 'reminder', 'cancelled', 'owner_new', 'owner_cancelled'] as const;
export type PlaceSmsKind = (typeof PLACE_SMS_KINDS)[number];

/** Root paths a place may not take (existing routes and language prefixes). Business-type slugs are checked in the API. */
export const RESERVED_SLUGS = new Set([
  'account',
  'admin',
  'agency',
  'alerts',
  'api',
  'api-access',
  'app',
  'b',
  'blog',
  'book',
  'booking',
  'bookings',
  'broker',
  'brokers',
  'checkout',
  'compare',
  'confirm',
  'contact',
  'crm',
  'demand',
  'districts',
  'en',
  'favicon',
  'finance',
  'help',
  'icon',
  'ka',
  'listings',
  'login',
  'logout',
  'lokacia',
  'manifest',
  'map',
  'maplibre',
  'new',
  'opengraph-image',
  'pages',
  'panel',
  'places',
  'pricing',
  'projects',
  'reports',
  'robots',
  'ru',
  'search',
  'services',
  'sitemap',
  'sitemaps',
  'static',
  'support',
  'terms',
  'privacy',
  'www',
]);

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/, 'მისამართი: 3-დან 40-მდე ლათინური ასო, ციფრი ან დეფისი')
  .refine((s) => !RESERVED_SLUGS.has(s), 'ეს მისამართი დაკავებულია');

/** Minutes from midnight. `to <= from` means the place closes after midnight (e.g. 18:00–02:00). */
export type DayHours = { from: number; to: number } | null;
/** Index 0 = Monday … 6 = Sunday. */
export type WeekHours = DayHours[];
const minute = z.number().int().min(0).max(1440);
export const weekHoursSchema = z.array(z.object({ from: minute.max(1439), to: minute }).nullable()).length(7);
export const DEFAULT_HOURS: WeekHours = [...Array.from({ length: 6 }, () => ({ from: 600, to: 1200 })), null];

const TBILISI_OFFSET_MS = 4 * 3600_000;
export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (v) =>
      !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) &&
      new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v,
    'თარიღი არასწორია',
  );

/** Calendar date in Tbilisi (YYYY-MM-DD). */
export const tbilisiDate = (d: Date | string) =>
  new Date(new Date(d).getTime() + TBILISI_OFFSET_MS).toISOString().slice(0, 10);
/** Clock time in Tbilisi (HH:MM). */
export const tbilisiTime = (d: Date | string) =>
  new Date(new Date(d).getTime() + TBILISI_OFFSET_MS).toISOString().slice(11, 16);
/** Tbilisi date + minutes from its midnight → UTC instant. */
export const tbilisiInstant = (date: string, minutes: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) - TBILISI_OFFSET_MS + minutes * 60_000);
export const addDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
/** 0 = Monday … 6 = Sunday. */
export const weekdayIndex = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
export const minutesToTime = (m: number) =>
  `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const timeToMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

export type BusyRange = { resourceId: string; startsAt: Date; endsAt: Date };
export type Slot = { startsAt: string; time: string; nextDay: boolean; resourceIds: string[] };

/** Free start times of one business day: inside opening hours, after the notice period, with at least one free resource. */
export function computeSlots(input: {
  date: string;
  hours: WeekHours;
  durationMin: number;
  stepMin: number;
  resourceIds: string[];
  busy: BusyRange[];
  now: Date;
  minNoticeMin: number;
  maxDaysAhead: number;
}): Slot[] {
  const { date, hours, durationMin, stepMin, resourceIds, busy, now, minNoticeMin, maxDaysAhead } = input;
  const day = hours[weekdayIndex(date)];
  if (!day || !resourceIds.length || durationMin <= 0 || stepMin <= 0) return [];
  if (date > addDays(tbilisiDate(now), maxDaysAhead)) return [];
  const close = day.to <= day.from ? day.to + 1440 : day.to;
  // open around the clock: a session may run past midnight into the next day's hours
  const next = hours[weekdayIndex(addDays(date, 1))];
  const latestEnd =
    close === 1440 && next?.from === 0 ? 1440 + (next.to <= next.from ? next.to + 1440 : next.to) : close;
  const earliest = now.getTime() + minNoticeMin * 60_000;
  const out: Slot[] = [];
  for (let m = day.from; m < close && m + durationMin <= latestEnd; m += stepMin) {
    const start = tbilisiInstant(date, m).getTime();
    if (start < earliest) continue;
    const end = start + durationMin * 60_000;
    const free = resourceIds.filter(
      (id) =>
        !busy.some((b) => b.resourceId === id && b.startsAt.getTime() < end && b.endsAt.getTime() > start),
    );
    if (free.length)
      out.push({
        startsAt: new Date(start).toISOString(),
        time: minutesToTime(m),
        nextDay: m >= 1440,
        resourceIds: free,
      });
  }
  return out;
}

export type Night = { date: string; resourceIds: string[] };

/** Start and end of a stay: check-in hour of the first day, check-out hour of the last. */
export const stayRange = (date: string, nights: number, checkInMin: number, checkOutMin: number) => ({
  startsAt: tbilisiInstant(date, checkInMin),
  endsAt: tbilisiInstant(addDays(date, nights), checkOutMin),
});

/** For each night from `from`: which houses are free. A stay needs the same house on every night. */
export function computeNights(input: {
  from: string;
  days: number;
  checkInMin: number;
  checkOutMin: number;
  resourceIds: string[];
  busy: BusyRange[];
  now: Date;
  minNoticeMin: number;
  maxDaysAhead: number;
}): Night[] {
  const last = addDays(tbilisiDate(input.now), input.maxDaysAhead);
  const earliest = input.now.getTime() + input.minNoticeMin * 60_000;
  return Array.from({ length: input.days }, (_, i) => {
    const date = addDays(input.from, i);
    const { startsAt, endsAt } = stayRange(date, 1, input.checkInMin, input.checkOutMin);
    const open = date <= last && startsAt.getTime() >= earliest;
    return {
      date,
      resourceIds: open
        ? input.resourceIds.filter(
            (id) =>
              !input.busy.some((b) => b.resourceId === id && b.startsAt < endsAt && b.endsAt > startsAt),
          )
        : [],
    };
  });
}

const text = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) =>
  text(max)
    .nullish()
    .transform((v) => v || null);

/** Photos come only from our own media storage, so a page can never embed a third-party URL. */
export const photoUrlSchema = z
  .string()
  .max(400)
  .regex(/^(\/api\/v1\/media\/|https:\/\/)[^\s"'<>]+$/);

const placeFields = {
  name: text(80).min(2),
  slug: slugSchema,
  category: z.enum(PLACE_CATEGORIES),
  about: optionalText(1500),
  phone: phoneSchema,
  address: text(160).min(3),
  lat: z.number().min(40.9).max(43.7).nullish(),
  lng: z.number().min(39.8).max(46.8).nullish(),
  directions: optionalText(400),
  parking: optionalText(200),
  instagram: z
    .string()
    .trim()
    .transform((v) =>
      v
        .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
        .replace(/^@/, '')
        .replace(/[/?].*$/, ''),
    )
    .pipe(z.string().regex(/^[A-Za-z0-9._]{0,30}$/))
    .nullish()
    .transform((v) => v || null),
};

export const placeCreateSchema = z.object({
  ...placeFields,
  hours: weekHoursSchema.default(DEFAULT_HOURS),
  resources: z.array(text(60).min(1)).min(1).max(TRIAL_MAX_RESOURCES),
  services: z
    .array(
      z.object({
        name: text(80).min(1),
        durationMin: z.number().int().min(5).max(1440),
        priceMinor: z.number().int().min(0).max(10_000_000).nullable(),
        mode: z.enum(SERVICE_MODES).default('fixed'),
      }),
    )
    .min(1)
    .max(50),
});
export type PlaceCreateInput = z.input<typeof placeCreateSchema>;

export const placeUpdateSchema = z
  .object({
    ...placeFields,
    hours: weekHoursSchema,
    photos: z.array(photoUrlSchema).max(10),
    slotStepMin: z.union([z.literal(10), z.literal(15), z.literal(20), z.literal(30), z.literal(60)]),
    minNoticeMin: z.number().int().min(0).max(2880),
    maxDaysAhead: z.number().int().min(1).max(180),
    remindHours: z.number().int().min(0).max(48),
    ownerSms: z.boolean(),
    active: z.boolean(),
  })
  .partial();
export type PlaceUpdateInput = z.input<typeof placeUpdateSchema>;

export const placeServiceSchema = z
  .object({
    name: text(80).min(1),
    description: optionalText(300),
    durationMin: z.number().int().min(5).max(1440),
    priceMinor: z.number().int().min(0).max(10_000_000).nullable(),
    mode: z.enum(SERVICE_MODES).default('fixed'),
    /** Hourly: units of `durationMin`; daily: nights. */
    minUnits: z.number().int().min(1).max(MAX_UNITS).default(1),
    maxUnits: z.number().int().min(1).max(MAX_UNITS).default(1),
    checkInMin: z.number().int().min(0).max(1439).default(840),
    checkOutMin: z.number().int().min(0).max(1439).default(720),
    /** Empty = any resource can do it. */
    resourceIds: z.array(uuidSchema).max(50).default([]),
    active: z.boolean().default(true),
  })
  .refine((v) => v.minUnits <= v.maxUnits, { path: ['maxUnits'], message: 'მაქსიმუმი მინიმუმზე ნაკლებია' })
  .refine((v) => v.mode !== 'daily' || v.checkOutMin <= v.checkInMin, {
    path: ['checkOutMin'],
    message: 'გასვლა შესვლის საათზე გვიან არ უნდა იყოს',
  });
export type PlaceServiceInput = z.input<typeof placeServiceSchema>;
export const placeResourceSchema = z.object({ name: text(60).min(1), active: z.boolean().default(true) });

export const slotsQuerySchema = z.object({
  serviceId: uuidSchema,
  date: dateSchema,
  resourceId: uuidSchema.optional(),
  units: z.coerce.number().int().min(1).max(MAX_UNITS).default(1),
  seats: z.coerce.number().int().min(1).max(MAX_SEATS).default(1),
});
export const nightsQuerySchema = z.object({
  serviceId: uuidSchema,
  from: dateSchema,
  days: z.coerce.number().int().min(1).max(62).default(42),
  resourceId: uuidSchema.optional(),
});

export const bookingCreateSchema = z.object({
  serviceId: uuidSchema,
  resourceId: uuidSchema.nullish(),
  startsAt: z.iso.datetime(),
  units: z.number().int().min(1).max(MAX_UNITS).default(1),
  seats: z.number().int().min(1).max(MAX_SEATS).default(1),
  name: text(80).min(2),
  phone: phoneSchema,
  note: optionalText(300),
});
export type BookingCreateInput = z.input<typeof bookingCreateSchema>;

/** Owner's manual entry (phone call, walk-in) or a blocked period. */
export const bookingManualSchema = z
  .object({
    kind: z.enum(['booking', 'block']),
    resourceId: uuidSchema,
    serviceId: uuidSchema.nullish(),
    startsAt: z.iso.datetime(),
    durationMin: z
      .number()
      .int()
      .min(5)
      .max(60 * 24 * 31),
    name: optionalText(80),
    phone: z.preprocess((v) => (v === '' ? null : v), phoneSchema.nullish()),
    note: optionalText(300),
    sms: z.boolean().default(false),
  })
  .refine((v) => v.kind === 'block' || !!v.name, { path: ['name'], message: 'ჩაწერეთ კლიენტის სახელი' });
export type BookingManualInput = z.input<typeof bookingManualSchema>;

export const bookingStatusSchema = z.object({
  status: z.enum(['confirmed', 'done', 'no_show', 'cancelled']),
});
export const bookingsRangeSchema = z
  .object({ from: dateSchema, to: dateSchema })
  .refine((v) => v.from <= v.to && addDays(v.from, 62) >= v.to, {
    path: ['to'],
    message: 'პერიოდი არასწორია',
  });
export const placesQuerySchema = z.object({
  category: z.enum(PLACE_CATEGORIES).optional(),
  limit: z.coerce.number().int().min(1).max(60).default(24),
});
export const adminPlacesQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});
export const placeCheckoutSchema = z.object({
  plan: z.enum(['standard', 'business']),
  months: z.union(
    PLAN_MONTHS.map((m) => z.literal(m)) as [z.ZodLiteral<1>, z.ZodLiteral<3>, z.ZodLiteral<12>],
  ),
});
export const adminPlacePlanSchema = z.object({
  plan: z.enum(PLACE_PLANS),
  months: z.number().int().min(1).max(24).default(1),
});

export type PlaceResourceDto = { id: string; name: string; active: boolean };
export type PlaceServiceDto = {
  id: string;
  name: string;
  description: string | null;
  durationMin: number;
  priceMinor: number | null;
  mode: ServiceMode;
  minUnits: number;
  maxUnits: number;
  checkInMin: number;
  checkOutMin: number;
  resourceIds: string[];
  active: boolean;
};
export type PlaceCardDto = {
  id: string;
  slug: string;
  name: string;
  category: PlaceCategory;
  address: string;
  photo: string | null;
  fromMinor: number | null;
  updatedAt: string;
};
export type PlacePublicDto = {
  id: string;
  slug: string;
  name: string;
  category: PlaceCategory;
  about: string | null;
  phone: string;
  address: string;
  lat: number | null;
  lng: number | null;
  directions: string | null;
  parking: string | null;
  instagram: string | null;
  photos: string[];
  hours: WeekHours;
  maxDaysAhead: number;
  bookable: boolean;
  resources: PlaceResourceDto[];
  services: PlaceServiceDto[];
};
export type PlaceOwnerDto = PlacePublicDto & {
  active: boolean;
  slotStepMin: number;
  minNoticeMin: number;
  remindHours: number;
  ownerSms: boolean;
  plan: PlacePlan;
  paidUntil: string | null;
  trialEndsAt: string;
  access: 'trial' | 'paid' | 'ended';
  smsUsed: number;
  smsLimit: number;
  maxResources: number;
  canPay: boolean;
};
export type PlaceBookingDto = {
  id: string;
  kind: 'booking' | 'block';
  source: 'online' | 'manual';
  status: BookingStatus;
  resourceId: string;
  serviceId: string | null;
  serviceName: string | null;
  startsAt: string;
  endsAt: string;
  customerName: string | null;
  customerPhone: string | null;
  note: string | null;
  priceMinor: number | null;
};
export type PlaceCustomerDto = {
  phone: string;
  name: string | null;
  visits: number;
  noShows: number;
  cancelled: number;
  lastAt: string;
  nextAt: string | null;
};
/** What the client sees behind the private link from the SMS. */
export type BookingPublicDto = {
  token: string;
  status: BookingStatus;
  startsAt: string;
  endsAt: string;
  seats: number;
  daily: boolean;
  serviceName: string | null;
  resourceName: string | null;
  priceMinor: number | null;
  canCancel: boolean;
  place: Pick<
    PlacePublicDto,
    'slug' | 'name' | 'phone' | 'address' | 'lat' | 'lng' | 'directions' | 'parking' | 'photos'
  >;
};
export type AdminPlaceRow = {
  id: string;
  slug: string;
  name: string;
  category: PlaceCategory;
  ownerPhone: string | null;
  plan: PlacePlan;
  access: 'trial' | 'paid' | 'ended';
  until: string | null;
  bookings30d: number;
  smsMonth: number;
  smsSegmentsMonth: number;
  createdAt: string;
};
