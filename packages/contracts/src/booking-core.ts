/**
 * Booking platform constants, time maths and response types. No zod here: the public booking page imports this file
 * directly (`@lokacia/contracts/core`) and must stay small.
 * Times are stored in UTC and shown in Tbilisi time, which is UTC+4 all year (no DST).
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
/** No longer offered (cottages by the day, 2026-12-28): kept in the data for pages made earlier, left out of every list, filter and form. */
export const RETIRED_PLACE_CATEGORIES: readonly PlaceCategory[] = ['cottage'];

export const PLACE_PLANS = ['free', 'standard', 'business'] as const;
export type PlacePlan = (typeof PLACE_PLANS)[number];

/** Single source for limits and prices: API enforcement, pricing section and admin all read this. */
export const PLACE_PLAN_INFO: Record<
  PlacePlan,
  { priceMinor: number; smsPerMonth: number; maxResources: number; booking: boolean }
> = {
  // booking SMS (confirmation, reminder, cancellation, the owner's own notice) is free for every registered place
  free: { priceMinor: 0, smsPerMonth: 50, maxResources: 1, booking: false },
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
  'for',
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
  'spaces',
  'support',
  'terms',
  'privacy',
  'www',
]);

/** Minutes from midnight. `to <= from` means the place closes after midnight (e.g. 18:00–02:00). */
export type DayHours = { from: number; to: number } | null;
/** Index 0 = Monday … 6 = Sunday. */
export type WeekHours = DayHours[];
export const DEFAULT_HOURS: WeekHours = [...Array.from({ length: 6 }, () => ({ from: 600, to: 1200 })), null];

const TBILISI_OFFSET_MS = 4 * 3600_000;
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
  /** null = a directory entry: a real business listed with its public address and number. It has no page here and cannot be booked online. */
  slug: string | null;
  name: string;
  category: PlaceCategory;
  address: string;
  photo: string | null;
  fromMinor: number | null;
  /** The business number, the same one its page shows. */
  phone: string;
  lat: number | null;
  lng: number | null;
  /** The place the home map opens on. */
  main?: boolean;
  /** A directory entry's own card on Google Maps, when it is known. */
  mapUrl?: string;
  updatedAt: string;
};
/** Every listed place that has a point on the map. The browser sorts them by distance, so a visitor's position is never sent to us. */
export type PlacePinDto = Omit<PlaceCardDto, 'updatedAt' | 'lat' | 'lng'> & { lat: number; lng: number };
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
