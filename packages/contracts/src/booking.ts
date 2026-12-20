import { z } from 'zod';
import {
  DEFAULT_HOURS,
  MAX_SEATS,
  MAX_UNITS,
  PLACE_CATEGORIES,
  PLACE_PLANS,
  PLAN_MONTHS,
  RESERVED_SLUGS,
  SERVICE_MODES,
  TRIAL_MAX_RESOURCES,
  addDays,
} from './booking-core';
import { phoneSchema, uuidSchema } from './common';

export * from './booking-core';

/** Request schemas of the booking platform. */
export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/, 'მისამართი: 3-დან 40-მდე ლათინური ასო, ციფრი ან დეფისი')
  .refine((s) => !RESERVED_SLUGS.has(s), 'ეს მისამართი დაკავებულია');

const minute = z.number().int().min(0).max(1440);
export const weekHoursSchema = z.array(z.object({ from: minute.max(1439), to: minute }).nullable()).length(7);
export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (v) =>
      !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) &&
      new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v,
    'თარიღი არასწორია',
  );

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
