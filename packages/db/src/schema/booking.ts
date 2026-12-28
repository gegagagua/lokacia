import { boolean, index, integer, jsonb, pgTable, text, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { BOOKING_STATUSES, PLACE_CATEGORIES, PLACE_PLANS, PLACE_SMS_KINDS, SERVICE_MODES, type WeekHours } from '@lokacia/contracts';
import { baseColumns, pointColumns, ts } from './_common';

/** A business with one public link (`lokacia.ge/<slug>`). Owned by a user, like listings. */
export const places = pgTable(
  'places',
  {
    ...baseColumns,
    ownerId: uuid('owner_id').notNull(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    category: text('category', { enum: PLACE_CATEGORIES }).notNull(),
    about: text('about'),
    phone: text('phone').notNull(),
    address: text('address').notNull(),
    ...pointColumns(),
    directions: text('directions'),
    parking: text('parking'),
    instagram: text('instagram'),
    photos: text('photos').array().notNull().default(sql`'{}'::text[]`),
    hours: jsonb('hours').$type<WeekHours>().notNull(),
    slotStepMin: integer('slot_step_min').notNull().default(30),
    minNoticeMin: integer('min_notice_min').notNull().default(60),
    maxDaysAhead: integer('max_days_ahead').notNull().default(30),
    remindHours: integer('remind_hours').notNull().default(24),
    ownerSms: boolean('owner_sms').notNull().default(true),
    active: boolean('active').notNull().default(true),
    plan: text('plan', { enum: PLACE_PLANS }).notNull().default('free'),
    paidUntil: ts('paid_until'),
    trialEndsAt: ts('trial_ends_at').notNull(),
  },
  (t) => [uniqueIndex('places_slug_uq').on(t.slug), index('places_owner_idx').on(t.ownerId), index('places_category_idx').on(t.category)],
);

/**
 * Directory entries: real businesses shown in the public list and on the map with their public address and number.
 * Nobody owns them here, they have no page and take no bookings; when the business makes its own page, its entry is soft-deleted.
 */
export const listedPlaces = pgTable(
  'listed_places',
  {
    ...baseColumns,
    name: text('name').notNull(),
    category: text('category', { enum: PLACE_CATEGORIES }).notNull(),
    phone: text('phone').notNull(),
    address: text('address').notNull(),
    ...pointColumns(),
    /** Where the entry was taken from. */
    source: text('source').notNull(),
    sort: integer('sort').notNull().default(0),
    /** The place the home map opens on; one row at most. */
    main: boolean('main').notNull().default(false),
    /** The place's id on Google Maps (cid). A link made of it opens the place's own card there: directions, call, opening hours. */
    mapRef: text('map_ref'),
  },
  (t) => [index('listed_places_category_idx').on(t.category)],
);

/** Something one client occupies at a time: a person, a court, a PC, a quad bike. */
export const placeResources = pgTable(
  'place_resources',
  {
    ...baseColumns,
    placeId: uuid('place_id').notNull(),
    name: text('name').notNull(),
    active: boolean('active').notNull().default(true),
    sort: integer('sort').notNull().default(0),
  },
  (t) => [index('place_resources_place_idx').on(t.placeId)],
);

export const placeServices = pgTable(
  'place_services',
  {
    ...baseColumns,
    placeId: uuid('place_id').notNull(),
    name: text('name').notNull(),
    description: text('description'),
    durationMin: integer('duration_min').notNull(),
    priceMinor: integer('price_minor'),
    mode: text('mode', { enum: SERVICE_MODES }).notNull().default('fixed'),
    minUnits: integer('min_units').notNull().default(1),
    maxUnits: integer('max_units').notNull().default(1),
    checkInMin: integer('check_in_min').notNull().default(840),
    checkOutMin: integer('check_out_min').notNull().default(720),
    resourceIds: uuid('resource_ids').array().notNull().default(sql`'{}'::uuid[]`),
    active: boolean('active').notNull().default(true),
    sort: integer('sort').notNull().default(0),
  },
  (t) => [index('place_services_place_idx').on(t.placeId)],
);

/** Bookings and blocked periods. Overlaps per resource are refused by the `place_bookings_no_overlap` exclusion constraint. */
export const placeBookings = pgTable(
  'place_bookings',
  {
    ...baseColumns,
    placeId: uuid('place_id').notNull(),
    resourceId: uuid('resource_id').notNull(),
    /** Several resources taken by one visitor (5 PCs for friends): rows share the id and change status together. */
    groupId: uuid('group_id').notNull(),
    serviceId: uuid('service_id'),
    kind: text('kind', { enum: ['booking', 'block'] }).notNull().default('booking'),
    source: text('source', { enum: ['online', 'manual'] }).notNull(),
    status: text('status', { enum: BOOKING_STATUSES }).notNull().default('confirmed'),
    startsAt: ts('starts_at').notNull(),
    endsAt: ts('ends_at').notNull(),
    serviceName: text('service_name'),
    priceMinor: integer('price_minor'),
    customerName: text('customer_name'),
    customerPhone: text('customer_phone'),
    note: text('note'),
    token: text('token').notNull(),
    smsEnabled: boolean('sms_enabled').notNull().default(true),
    remindedAt: ts('reminded_at'),
  },
  (t) => [
    uniqueIndex('place_bookings_token_uq').on(t.token),
    index('place_bookings_place_idx').on(t.placeId, t.startsAt),
    index('place_bookings_group_idx').on(t.groupId),
    index('place_bookings_phone_idx').on(t.placeId, t.customerPhone),
    index('place_bookings_remind_idx').on(t.startsAt).where(sql`reminded_at IS NULL AND status = 'confirmed'`),
  ],
);

/** One row per message of a booking: monthly limits, cost and "was it sent" all come from here. */
export const placeSms = pgTable(
  'place_sms',
  {
    ...baseColumns,
    placeId: uuid('place_id').notNull(),
    bookingId: uuid('booking_id').notNull(),
    kind: text('kind', { enum: PLACE_SMS_KINDS }).notNull(),
    to: text('to').notNull(),
    segments: integer('segments').notNull().default(1),
    status: text('status', { enum: ['sending', 'sent', 'failed', 'over_limit'] }).notNull(),
    providerId: text('provider_id'),
    error: text('error'),
  },
  (t) => [uniqueIndex('place_sms_booking_kind_uq').on(t.bookingId, t.kind), index('place_sms_place_idx').on(t.placeId, t.createdAt)],
);

/** Plan payments. The webhook is the only thing that marks an order paid. */
export const placeOrders = pgTable(
  'place_orders',
  {
    ...baseColumns,
    placeId: uuid('place_id').notNull(),
    userId: uuid('user_id').notNull(),
    plan: text('plan', { enum: PLACE_PLANS }).notNull(),
    months: integer('months').notNull(),
    amountMinor: integer('amount_minor').notNull(),
    status: text('status', { enum: ['pending', 'paid', 'failed'] }).notNull().default('pending'),
    sessionId: text('session_id'),
    paymentId: text('payment_id'),
    paidAt: ts('paid_at'),
    /** The buyer's Google Analytics client id, kept only when they agreed to Analytics, so the paid plan is counted as their purchase. */
    analyticsId: text('analytics_id'),
  },
  (t) => [index('place_orders_place_idx').on(t.placeId, t.createdAt), uniqueIndex('place_orders_payment_uq').on(t.paymentId).where(sql`payment_id IS NOT NULL`)],
);
