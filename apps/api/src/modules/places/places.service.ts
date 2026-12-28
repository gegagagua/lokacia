import { Injectable, Logger } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { and, asc, businessTypes, desc, eq, gt, gte, ilike, inArray, isNotNull, isNull, listedPlaces, lt, ne, newId, notInArray, or, placeBookings, placeOrders, placeResources, places, placeServices, placeSms, sql, users, type Tx } from '@lokacia/db';
import {
  addDays, computeNights, computeSlots, RETIRED_PLACE_CATEGORIES, type Night, type nightsQuerySchema, PLACE_PLAN_INFO, type PlacePlan, stayRange, tbilisiDate, tbilisiInstant, TRIAL_DAYS, TRIAL_MAX_RESOURCES, type adminPlacePlanSchema, type AdminPlaceRow, type bookingCreateSchema, type bookingManualSchema,
  type BookingPublicDto, type BookingStatus, type PlaceBookingDto, type PlaceCardDto, PlacePinDto, type PlaceCategory, type placeCheckoutSchema, type placeCreateSchema, type PlaceCustomerDto, type PlaceOwnerDto, type PlacePublicDto,
  type placeResourceSchema, type placeServiceSchema, type placeUpdateSchema, type Slot, type slotsQuerySchema,
} from '@lokacia/contracts';
import type { z } from 'zod';
import { DbService } from '../../common/db.service';
import { problems } from '../../common/problem';
import { RateLimitService } from '../../common/redis.service';
import type { AuthUser } from '../../common/request';
import { DodoClient } from './dodo.client';
import { AnalyticsService } from '../../integrations/analytics/analytics.service';
import { monthStart, placeAccess, PlacesSmsService, smsLimit } from './places-sms.service';

type PlaceRow = typeof places.$inferSelect;
type BookingRow = typeof placeBookings.$inferSelect;
type ServiceRow = typeof placeServices.$inferSelect;
type ResourceRow = typeof placeResources.$inferSelect;
const MIN = 60_000;
const UUID = /^[0-9a-f-]{36}$/i;
const MAX_PLACES_PER_USER = 10;
const token = () => randomBytes(9).toString('base64url');
/** A directory entry's own card on Google Maps, made of the id kept with the entry. */
const mapUrl = (ref: string | null) => (ref ? { mapUrl: `https://www.google.com/maps?cid=${ref}` } : {});

/** Postgres error code through drizzle's wrapper. */
function pgCode(e: unknown): string | undefined {
  const err = e as { code?: string; cause?: { code?: string } };
  return err?.cause?.code ?? err?.code;
}
const EXCLUSION = '23P01';
const UNIQUE = '23505';

@Injectable()
export class PlacesService {
  private readonly logger = new Logger('Places');
  constructor(
    private readonly dbs: DbService,
    private readonly rate: RateLimitService,
    private readonly sms: PlacesSmsService,
    private readonly dodo: DodoClient,
    private readonly analytics: AnalyticsService,
  ) {}

  // ---------- public ----------

  async list(q: { category?: PlaceCategory; limit: number }): Promise<PlaceCardDto[]> {
    const rows = await this.dbs.db
      .select({ p: places, fromMinor: sql<number | null>`(select min(ps.price_minor) from place_services ps where ps.place_id = "places"."id" and ps.active and ps.deleted_at is null)` })
      .from(places)
      .where(and(eq(places.active, true), isNull(places.deletedAt), notInArray(places.category, [...RETIRED_PLACE_CATEGORIES]), q.category ? eq(places.category, q.category) : undefined))
      .orderBy(desc(places.createdAt))
      .limit(q.limit);
    const own: PlaceCardDto[] = rows.map(({ p, fromMinor }) => ({ id: p.id, slug: p.slug, name: p.name, category: p.category, address: p.address, photo: p.photos[0] ?? null, fromMinor, phone: p.phone, lat: p.lat, lng: p.lng, updatedAt: p.updatedAt.toISOString() }));
    if (own.length >= q.limit) return own;
    // places with a page come first; directory entries fill the rest of the list
    const listed = await this.listed(q.category, q.limit - own.length);
    return [...own, ...listed.map((l) => ({ id: l.id, slug: null, name: l.name, category: l.category, address: l.address, photo: null, fromMinor: null, phone: l.phone, lat: l.lat, lng: l.lng, ...mapUrl(l.mapRef), updatedAt: l.updatedAt.toISOString() }))];
  }

  /** Directory entries: businesses listed with their public contact details, without a page or booking. */
  private listed(category: PlaceCategory | undefined, limit: number) {
    return this.dbs.db
      .select()
      .from(listedPlaces)
      .where(and(isNull(listedPlaces.deletedAt), category ? eq(listedPlaces.category, category) : undefined))
      .orderBy(asc(listedPlaces.sort), asc(listedPlaces.createdAt))
      .limit(limit);
  }

  async pins(): Promise<PlacePinDto[]> {
    const rows = await this.dbs.db
      .select({ id: places.id, slug: places.slug, name: places.name, category: places.category, address: places.address, phone: places.phone, photos: places.photos, lat: places.lat, lng: places.lng, fromMinor: sql<number | null>`(select min(ps.price_minor) from place_services ps where ps.place_id = "places"."id" and ps.active and ps.deleted_at is null)` })
      .from(places)
      .where(and(eq(places.active, true), isNull(places.deletedAt), notInArray(places.category, [...RETIRED_PLACE_CATEGORIES]), isNotNull(places.lat), isNotNull(places.lng)))
      .orderBy(desc(places.createdAt))
      .limit(5000);
    const own: PlacePinDto[] = rows.map(({ photos, lat, lng, ...r }) => ({ ...r, photo: photos[0] ?? null, lat: lat!, lng: lng! }));
    const listed = await this.listed(undefined, 5000);
    return [...own, ...listed.flatMap((l) => (l.lat === null || l.lng === null ? [] : [{ id: l.id, slug: null, name: l.name, category: l.category, address: l.address, phone: l.phone, photo: null, fromMinor: null, lat: l.lat, lng: l.lng, ...(l.main ? { main: true } : {}), ...mapUrl(l.mapRef) }]))];
  }

  private async publicPlace(slug: string) {
    const p = await this.dbs.db.query.places.findFirst({ where: and(eq(places.slug, slug.toLowerCase()), eq(places.active, true), isNull(places.deletedAt)) });
    if (!p) throw problems.notFound('ადგილი');
    return p;
  }

  private async parts(placeId: string) {
    const [resources, services] = await Promise.all([
      this.dbs.db.select().from(placeResources).where(and(eq(placeResources.placeId, placeId), isNull(placeResources.deletedAt))).orderBy(asc(placeResources.sort), asc(placeResources.createdAt)),
      this.dbs.db.select().from(placeServices).where(and(eq(placeServices.placeId, placeId), isNull(placeServices.deletedAt))).orderBy(asc(placeServices.sort), asc(placeServices.createdAt)),
    ]);
    return { resources, services };
  }

  private toPublic(p: PlaceRow, resources: ResourceRow[], services: ServiceRow[]): PlacePublicDto {
    return {
      id: p.id, slug: p.slug, name: p.name, category: p.category, about: p.about, phone: p.phone, address: p.address, lat: p.lat, lng: p.lng, directions: p.directions, parking: p.parking,
      instagram: p.instagram, photos: p.photos, hours: p.hours, maxDaysAhead: p.maxDaysAhead,
      bookable: p.active && placeAccess(p) !== 'ended',
      resources: resources.map((r) => ({ id: r.id, name: r.name, active: r.active })),
      services: services.map((s) => ({ id: s.id, name: s.name, description: s.description, durationMin: s.durationMin, priceMinor: s.priceMinor, mode: s.mode, minUnits: s.minUnits, maxUnits: s.maxUnits, checkInMin: s.checkInMin, checkOutMin: s.checkOutMin, resourceIds: s.resourceIds, active: s.active })),
    };
  }

  async bySlug(slug: string): Promise<PlacePublicDto> {
    const p = await this.publicPlace(slug);
    const { resources, services } = await this.parts(p.id);
    return this.toPublic(p, resources.filter((r) => r.active), services.filter((s) => s.active));
  }

  /** Active service plus the active resources that can perform it. */
  private async offer(p: PlaceRow, serviceId: string, resourceId?: string | null) {
    const { resources, services } = await this.parts(p.id);
    const service = services.find((s) => s.id === serviceId && s.active);
    if (!service) throw problems.notFound('სერვისი');
    const able = resources.filter((r) => r.active && (!service.resourceIds.length || service.resourceIds.includes(r.id)));
    const chosen = resourceId ? able.filter((r) => r.id === resourceId) : able;
    if (resourceId && !chosen.length) throw problems.badRequest('ეს არჩევანი ამ სერვისზე მიუწვდომელია');
    return { service, resources: chosen };
  }

  private busy(resourceIds: string[], from: Date, to: Date) {
    return this.dbs.db
      .select({ resourceId: placeBookings.resourceId, startsAt: placeBookings.startsAt, endsAt: placeBookings.endsAt })
      .from(placeBookings)
      .where(and(inArray(placeBookings.resourceId, resourceIds), ne(placeBookings.status, 'cancelled'), isNull(placeBookings.deletedAt), lt(placeBookings.startsAt, to), gt(placeBookings.endsAt, from)));
  }

  private async daySlots(p: PlaceRow, service: ServiceRow, resourceIds: string[], date: string, units: number): Promise<Slot[]> {
    if (!resourceIds.length || service.mode === 'daily') return [];
    const busy = await this.busy(resourceIds, tbilisiInstant(date, 0), tbilisiInstant(date, 3 * 1440));
    return computeSlots({ date, hours: p.hours, durationMin: service.durationMin * units, stepMin: p.slotStepMin, resourceIds, busy, now: new Date(), minNoticeMin: p.minNoticeMin, maxDaysAhead: p.maxDaysAhead });
  }

  private async nightsFrom(p: PlaceRow, service: ServiceRow, resourceIds: string[], from: string, days: number): Promise<Night[]> {
    if (!resourceIds.length || service.mode !== 'daily') return [];
    const busy = await this.busy(resourceIds, tbilisiInstant(from, 0), tbilisiInstant(addDays(from, days), 1440));
    return computeNights({ from, days, checkInMin: service.checkInMin, checkOutMin: service.checkOutMin, resourceIds, busy, now: new Date(), minNoticeMin: p.minNoticeMin, maxDaysAhead: p.maxDaysAhead });
  }

  private checkUnits(service: ServiceRow, units: number, seats = 1) {
    const [min, max] = service.mode === 'fixed' ? [1, 1] : [service.minUnits, service.maxUnits];
    if (units < min || units > max) throw problems.badRequest('არჩეული ხანგრძლივობა დაშვებულ ფარგლებში არ არის');
    if (seats > 1 && service.mode !== 'hourly') throw problems.badRequest('ამ სერვისზე ერთდროულად ერთი ჯავშანია შესაძლებელი');
  }

  async slots(slug: string, q: z.infer<typeof slotsQuerySchema>) {
    const p = await this.publicPlace(slug);
    if (placeAccess(p) === 'ended') return { date: q.date, slots: [] };
    const { service, resources } = await this.offer(p, q.serviceId, q.resourceId);
    this.checkUnits(service, q.units, q.seats);
    const slots = await this.daySlots(p, service, resources.map((r) => r.id), q.date, q.units);
    return { date: q.date, slots: slots.filter((s) => s.resourceIds.length >= q.seats).map(({ startsAt, time, nextDay, resourceIds }) => ({ startsAt, time, nextDay, free: resourceIds.length })) };
  }

  /** Free nights of a house-by-the-day service. `resourceIds` let the page offer only stays that fit one house. */
  async nights(slug: string, q: z.infer<typeof nightsQuerySchema>) {
    const p = await this.publicPlace(slug);
    if (placeAccess(p) === 'ended') return { nights: [] };
    const { service, resources } = await this.offer(p, q.serviceId, q.resourceId);
    return { nights: await this.nightsFrom(p, service, resources.map((r) => r.id), q.from, q.days) };
  }

  /** Resources free for the whole requested time, or [] when the time is not on offer. */
  private async freeFor(p: PlaceRow, service: ServiceRow, resourceIds: string[], startsAt: Date, units: number) {
    const date = tbilisiDate(startsAt);
    if (service.mode === 'daily') {
      if (stayRange(date, units, service.checkInMin, service.checkOutMin).startsAt.getTime() !== startsAt.getTime()) return [];
      const nights = await this.nightsFrom(p, service, resourceIds, date, units);
      return resourceIds.filter((id) => nights.every((n) => n.resourceIds.includes(id)));
    }
    // after-midnight times belong to the previous business day
    const days = await Promise.all([date, addDays(date, -1)].map((d) => this.daySlots(p, service, resourceIds, d, units)));
    return days.flat().find((s) => s.startsAt === startsAt.toISOString())?.resourceIds ?? [];
  }

  async book(slug: string, input: z.infer<typeof bookingCreateSchema>, ip: string): Promise<BookingPublicDto> {
    const p = await this.publicPlace(slug);
    if (placeAccess(p) === 'ended') throw problems.conflict('ონლაინ ჩაწერა დროებით გამორთულია. დარეკეთ მითითებულ ნომერზე.');
    const { service, resources } = await this.offer(p, input.serviceId, input.resourceId);
    this.checkUnits(service, input.units, input.seats);
    const startsAt = new Date(input.startsAt);
    const ids = resources.map((r) => r.id);
    const taken = () => problems.conflict(input.seats > 1 ? 'ამ დროს ამდენი თავისუფალი ადგილი აღარ არის. აირჩიეთ სხვა დრო.' : 'ეს დრო უკვე დაკავებულია. აირჩიეთ სხვა.');
    if ((await this.freeFor(p, service, ids, startsAt, input.units)).length < input.seats) throw taken();

    // Every booking sends an SMS to the given number, so the public form is limited per visitor and per phone.
    await this.rate.hit(`place-book:ip:${ip}`, 20, 3600);
    await this.rate.hit(`place-book:phone:${input.phone}`, 6, 86_400);
    const [upcoming] = await this.dbs.db
      .select({ n: sql<number>`count(distinct ${placeBookings.groupId})::int` })
      .from(placeBookings)
      .where(and(eq(placeBookings.placeId, p.id), eq(placeBookings.customerPhone, input.phone), eq(placeBookings.source, 'online'), eq(placeBookings.status, 'confirmed'), gte(placeBookings.startsAt, new Date())));
    if ((upcoming?.n ?? 0) >= 3) throw problems.conflict('ამ ნომერზე უკვე 3 მომავალი ჩაწერაა. დარეკეთ ადგილზე.');

    const endsAt = service.mode === 'daily' ? stayRange(tbilisiDate(startsAt), input.units, service.checkInMin, service.checkOutMin).endsAt : new Date(startsAt.getTime() + service.durationMin * input.units * MIN);
    // The database refuses overlaps. When another visitor wins the race, look again: a different resource may still be free.
    for (let attempt = 0; attempt < 4; attempt++) {
      const free = await this.freeFor(p, service, ids, startsAt, input.units);
      if (free.length < input.seats) throw taken();
      const groupId = newId();
      const rows = await this.insertBookings(
        free.slice(0, input.seats).map((resourceId) => ({
          placeId: p.id, resourceId, groupId, serviceId: service.id, source: 'online' as const, startsAt, endsAt, serviceName: service.name, priceMinor: service.priceMinor === null ? null : service.priceMinor * input.units,
          customerName: input.name, customerPhone: input.phone, note: input.note, token: token(),
        })),
      );
      if (!rows) continue;
      await this.sms.enqueue(rows[0]!.id, 'confirm');
      if (p.ownerSms) await this.sms.enqueue(rows[0]!.id, 'owner_new');
      return this.toBookingPublic(rows[0]!, p);
    }
    throw taken();
  }

  /** All or nothing. Returns null when a resource is already taken for that time. */
  private async insertBookings(values: (typeof placeBookings.$inferInsert)[]) {
    try {
      // One writer per place at a time. Simultaneous inserts for the same hour would otherwise wait on each other in the
      // exclusion index, and Postgres resolves such a knot only one request per second.
      return await this.dbs.db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`book:${values[0]!.placeId}`}, 0))`);
        return tx.insert(placeBookings).values(values).returning();
      });
    } catch (e) {
      // 40P01 (deadlock) should not happen with the lock above; if it does, look again
      if (pgCode(e) === EXCLUSION || pgCode(e) === '40P01') return null;
      throw e;
    }
  }

  private async toBookingPublic(b: BookingRow, p: PlaceRow): Promise<BookingPublicDto> {
    const group = await this.dbs.db
      .select({ name: placeResources.name, priceMinor: placeBookings.priceMinor })
      .from(placeBookings)
      .innerJoin(placeResources, eq(placeResources.id, placeBookings.resourceId))
      .where(eq(placeBookings.groupId, b.groupId))
      .orderBy(asc(placeResources.sort), asc(placeResources.createdAt));
    const service = b.serviceId ? await this.dbs.db.query.placeServices.findFirst({ where: eq(placeServices.id, b.serviceId), columns: { mode: true } }) : undefined;
    return {
      token: b.token, status: b.status, startsAt: b.startsAt.toISOString(), endsAt: b.endsAt.toISOString(), serviceName: b.serviceName, seats: group.length, daily: service?.mode === 'daily', resourceName: group.map((g) => g.name).join(', ') || null,
      priceMinor: b.priceMinor === null ? null : group.reduce((sum, g) => sum + (g.priceMinor ?? 0), 0),
      canCancel: b.status === 'confirmed' && b.startsAt > new Date(),
      place: { slug: p.slug, name: p.name, phone: p.phone, address: p.address, lat: p.lat, lng: p.lng, directions: p.directions, parking: p.parking, photos: p.photos },
    };
  }

  private async byToken(t: string) {
    const b = /^[\w-]{12}$/.test(t) ? await this.dbs.db.query.placeBookings.findFirst({ where: and(eq(placeBookings.token, t), eq(placeBookings.kind, 'booking'), isNull(placeBookings.deletedAt)) }) : undefined;
    const p = b && (await this.dbs.db.query.places.findFirst({ where: and(eq(places.id, b.placeId), isNull(places.deletedAt)) }));
    if (!b || !p) throw problems.notFound('ჩაწერა');
    return { b, p };
  }

  async publicBooking(t: string, ip: string) {
    await this.rate.hit(`place-token:${ip}`, 120, 600);
    const { b, p } = await this.byToken(t);
    return this.toBookingPublic(b, p);
  }

  async publicCancel(t: string, ip: string) {
    await this.rate.hit(`place-token:${ip}`, 120, 600);
    const { b, p } = await this.byToken(t);
    const rows = await this.dbs.db
      .update(placeBookings)
      .set({ status: 'cancelled' })
      .where(and(eq(placeBookings.groupId, b.groupId), eq(placeBookings.status, 'confirmed'), gt(placeBookings.startsAt, new Date())))
      .returning();
    const row = rows.find((x) => x.id === b.id);
    if (!row) throw problems.conflict('ამ ჩაწერის გაუქმება უკვე შეუძლებელია');
    if (p.ownerSms) await this.sms.enqueue(b.id, 'owner_cancelled');
    return this.toBookingPublic(row, p);
  }

  // ---------- owner ----------

  /** Foreign places look like missing ones (404), so ids reveal nothing. */
  private async own(user: AuthUser, id: string) {
    const p = UUID.test(id) ? await this.dbs.db.query.places.findFirst({ where: and(eq(places.id, id), isNull(places.deletedAt)) }) : undefined;
    if (!p || (p.ownerId !== user.id && user.role !== 'admin')) throw problems.notFound('ადგილი');
    return p;
  }

  private maxResources(p: PlaceRow) {
    return { trial: TRIAL_MAX_RESOURCES, paid: PLACE_PLAN_INFO[p.plan].maxResources, ended: PLACE_PLAN_INFO.free.maxResources }[placeAccess(p)];
  }

  private async toOwner(p: PlaceRow): Promise<PlaceOwnerDto> {
    const [{ resources, services }, smsUsed] = await Promise.all([this.parts(p.id), this.sms.used(p.id)]);
    return {
      ...this.toPublic(p, resources, services),
      active: p.active, slotStepMin: p.slotStepMin, minNoticeMin: p.minNoticeMin, remindHours: p.remindHours, ownerSms: p.ownerSms, plan: p.plan, paidUntil: p.paidUntil?.toISOString() ?? null,
      trialEndsAt: p.trialEndsAt.toISOString(), access: placeAccess(p), smsUsed, smsLimit: smsLimit(p), maxResources: this.maxResources(p), canPay: this.dodo.configured,
    };
  }

  async mine(user: AuthUser) {
    const rows = await this.dbs.db.select().from(places).where(and(eq(places.ownerId, user.id), isNull(places.deletedAt))).orderBy(asc(places.createdAt));
    return Promise.all(rows.map((p) => this.toOwner(p)));
  }

  async get(user: AuthUser, id: string) {
    return this.toOwner(await this.own(user, id));
  }

  /** Is the address free? `/cafe`-style business-type pages live at the same level. */
  async slugFree(slug: string, exceptId?: string) {
    const [taken, type] = await Promise.all([
      this.dbs.db.query.places.findFirst({ where: and(eq(places.slug, slug), exceptId ? ne(places.id, exceptId) : undefined), columns: { id: true } }),
      this.dbs.db.query.businessTypes.findFirst({ where: eq(businessTypes.slug, slug), columns: { id: true } }),
    ]);
    return !taken && !type;
  }

  async create(user: AuthUser, input: z.infer<typeof placeCreateSchema>) {
    const { resources, services, ...fields } = input;
    const existing = await this.dbs.db.select({ trialEndsAt: places.trialEndsAt, deletedAt: places.deletedAt }).from(places).where(eq(places.ownerId, user.id)).orderBy(asc(places.createdAt));
    // deleted ones count for the trial (one per account) but not for the limit
    // the admin adds places for other people
    if (user.role !== 'admin' && existing.filter((p) => !p.deletedAt).length >= MAX_PLACES_PER_USER) throw problems.conflict(`ერთ ანგარიშზე მაქსიმუმ ${MAX_PLACES_PER_USER} ადგილია`);
    if (!(await this.slugFree(fields.slug))) throw problems.conflict('ეს მისამართი დაკავებულია. აირჩიეთ სხვა.');
    // one trial per account: further places share the first one's end date (deleted places count too)
    const trialEndsAt = existing[0]?.trialEndsAt ?? new Date(Date.now() + TRIAL_DAYS * 86_400_000);
    const p = await this.catchSlug(
      this.dbs.db.transaction(async (tx) => {
        const [row] = await tx.insert(places).values({ ...fields, ownerId: user.id, trialEndsAt }).returning();
        await tx.insert(placeResources).values(resources.map((name, sort) => ({ placeId: row!.id, name, sort })));
        await tx.insert(placeServices).values(services.map((s, sort) => ({ ...s, maxUnits: { fixed: 1, hourly: 6, daily: 14 }[s.mode], placeId: row!.id, sort })));
        return row!;
      }),
    );
    return this.toOwner(p);
  }

  private async catchSlug<T>(q: Promise<T>) {
    try {
      return await q;
    } catch (e) {
      if (pgCode(e) === UNIQUE) throw problems.conflict('ეს მისამართი დაკავებულია. აირჩიეთ სხვა.');
      throw e;
    }
  }

  async update(user: AuthUser, id: string, patch: z.infer<typeof placeUpdateSchema>) {
    const p = await this.own(user, id);
    if (patch.slug && patch.slug !== p.slug && !(await this.slugFree(patch.slug, p.id))) throw problems.conflict('ეს მისამართი დაკავებულია. აირჩიეთ სხვა.');
    if (!Object.keys(patch).length) return this.toOwner(p);
    const [row] = await this.catchSlug(this.dbs.db.update(places).set(patch).where(eq(places.id, p.id)).returning());
    return this.toOwner(row!);
  }

  // resources

  private async checkResourceLimit(tx: Tx, p: PlaceRow, exceptId?: string) {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${p.id}, 0))`);
    const rows = await tx.select({ id: placeResources.id }).from(placeResources).where(and(eq(placeResources.placeId, p.id), eq(placeResources.active, true), isNull(placeResources.deletedAt), exceptId ? ne(placeResources.id, exceptId) : undefined));
    const max = this.maxResources(p);
    if (rows.length >= max) throw problems.conflict(`თქვენს პაკეტში აქტიურია მაქსიმუმ ${max}`);
  }

  async addResource(user: AuthUser, id: string, input: z.infer<typeof placeResourceSchema>) {
    const p = await this.own(user, id);
    await this.dbs.db.transaction(async (tx) => {
      if (input.active) await this.checkResourceLimit(tx, p);
      await tx.insert(placeResources).values({ ...input, placeId: p.id, sort: 1000 });
    });
    return this.toOwner(p);
  }

  async updateResource(user: AuthUser, id: string, resourceId: string, input: z.infer<typeof placeResourceSchema>) {
    const p = await this.own(user, id);
    const r = await this.resource(p, resourceId);
    await this.dbs.db.transaction(async (tx) => {
      if (input.active && !r.active) await this.checkResourceLimit(tx, p, r.id);
      await tx.update(placeResources).set(input).where(eq(placeResources.id, r.id));
    });
    return this.toOwner(p);
  }

  private async resource(p: PlaceRow, resourceId: string) {
    const r = UUID.test(resourceId) ? await this.dbs.db.query.placeResources.findFirst({ where: and(eq(placeResources.id, resourceId), eq(placeResources.placeId, p.id), isNull(placeResources.deletedAt)) }) : undefined;
    if (!r) throw problems.notFound('რესურსი');
    return r;
  }

  async removeResource(user: AuthUser, id: string, resourceId: string) {
    const p = await this.own(user, id);
    const r = await this.resource(p, resourceId);
    const future = await this.dbs.db.query.placeBookings.findFirst({ where: and(eq(placeBookings.resourceId, r.id), eq(placeBookings.kind, 'booking'), eq(placeBookings.status, 'confirmed'), gt(placeBookings.endsAt, new Date())) });
    if (future) throw problems.conflict('მომავალი ჩაწერები აქვს. ჯერ გააუქმეთ ისინი, ან დროებით გამორთეთ.');
    await this.dbs.db.transaction(async (tx) => {
      await tx.update(placeResources).set({ deletedAt: new Date(), active: false }).where(eq(placeResources.id, r.id));
      // A service limited to only this resource must not silently become "anyone can do it" (empty list): switch it off.
      await tx.update(placeServices).set({ active: false }).where(and(eq(placeServices.placeId, p.id), sql`${placeServices.resourceIds} = ARRAY[${r.id}]::uuid[]`));
      await tx.update(placeServices).set({ resourceIds: sql`array_remove(${placeServices.resourceIds}, ${r.id}::uuid)` }).where(and(eq(placeServices.placeId, p.id), sql`cardinality(${placeServices.resourceIds}) > 1`));
    });
    return this.toOwner(p);
  }

  // services

  private async checkServiceResources(p: PlaceRow, ids: string[]) {
    if (!ids.length) return;
    const { resources } = await this.parts(p.id);
    if (ids.some((x) => !resources.some((r) => r.id === x))) throw problems.badRequest('უცნობი რესურსი');
  }

  async addService(user: AuthUser, id: string, input: z.infer<typeof placeServiceSchema>) {
    const p = await this.own(user, id);
    await this.checkServiceResources(p, input.resourceIds);
    const { services } = await this.parts(p.id);
    if (services.length >= 100) throw problems.conflict('მაქსიმუმ 100 სერვისი');
    await this.dbs.db.insert(placeServices).values({ ...input, placeId: p.id, sort: services.length });
    return this.toOwner(p);
  }

  async updateService(user: AuthUser, id: string, serviceId: string, input: z.infer<typeof placeServiceSchema>) {
    const p = await this.own(user, id);
    await this.checkServiceResources(p, input.resourceIds);
    await this.touchService(p, serviceId, input);
    return this.toOwner(p);
  }

  async removeService(user: AuthUser, id: string, serviceId: string) {
    const p = await this.own(user, id);
    await this.touchService(p, serviceId, { deletedAt: new Date(), active: false });
    return this.toOwner(p);
  }

  private async touchService(p: PlaceRow, serviceId: string, set: Partial<typeof placeServices.$inferInsert>) {
    const rows = UUID.test(serviceId) ? await this.dbs.db.update(placeServices).set(set).where(and(eq(placeServices.id, serviceId), eq(placeServices.placeId, p.id), isNull(placeServices.deletedAt))).returning({ id: placeServices.id }) : [];
    if (!rows.length) throw problems.notFound('სერვისი');
  }

  // bookings

  private toBooking(b: BookingRow): PlaceBookingDto {
    return {
      id: b.id, kind: b.kind, source: b.source, status: b.status, resourceId: b.resourceId, serviceId: b.serviceId, serviceName: b.serviceName, startsAt: b.startsAt.toISOString(), endsAt: b.endsAt.toISOString(),
      customerName: b.customerName, customerPhone: b.customerPhone, note: b.note, priceMinor: b.priceMinor,
    };
  }

  async bookings(user: AuthUser, id: string, q: { from: string; to: string }) {
    const p = await this.own(user, id);
    const rows = await this.dbs.db
      .select()
      .from(placeBookings)
      .where(and(eq(placeBookings.placeId, p.id), isNull(placeBookings.deletedAt), lt(placeBookings.startsAt, tbilisiInstant(q.to, 1440)), gt(placeBookings.endsAt, tbilisiInstant(q.from, 0))))
      .orderBy(asc(placeBookings.startsAt))
      .limit(2000);
    return rows.map((b) => this.toBooking(b));
  }

  async addBooking(user: AuthUser, id: string, input: z.infer<typeof bookingManualSchema>) {
    const p = await this.own(user, id);
    await this.resource(p, input.resourceId);
    const block = input.kind === 'block';
    const service = !block && input.serviceId ? (await this.parts(p.id)).services.find((s) => s.id === input.serviceId) : undefined;
    if (!block && input.serviceId && !service) throw problems.notFound('სერვისი');
    const startsAt = new Date(input.startsAt);
    const smsEnabled = !block && input.sms && !!input.phone;
    const units = service?.mode === 'hourly' ? input.durationMin / service.durationMin : service?.mode === 'daily' ? Math.max(1, Math.round(input.durationMin / 1440)) : 1;
    const rows = await this.insertBookings([{
      placeId: p.id, resourceId: input.resourceId, groupId: newId(), serviceId: service?.id ?? null, kind: input.kind, source: 'manual', startsAt, endsAt: new Date(startsAt.getTime() + input.durationMin * MIN), serviceName: service?.name ?? null,
      priceMinor: service?.priceMinor == null ? null : Math.round(service.priceMinor * units), customerName: block ? null : input.name, customerPhone: block ? null : (input.phone ?? null), note: input.note, token: token(), smsEnabled,
    }]);
    const row = rows?.[0];
    if (!row) throw problems.conflict('ამ დროს უკვე დაკავებულია');
    if (smsEnabled && startsAt > new Date()) await this.sms.enqueue(row.id, 'confirm');
    return this.toBooking(row);
  }

  async setBookingStatus(user: AuthUser, id: string, bookingId: string, status: BookingStatus) {
    const p = await this.own(user, id);
    const b = UUID.test(bookingId) ? await this.dbs.db.query.placeBookings.findFirst({ where: and(eq(placeBookings.id, bookingId), eq(placeBookings.placeId, p.id), isNull(placeBookings.deletedAt)) }) : undefined;
    if (!b) throw problems.notFound('ჩაწერა');
    if (b.status === status) return this.toBooking(b);
    if (b.status === 'cancelled') throw problems.invalidTransition(b.status, status); // its time may already be taken
    if (b.kind === 'block' && status !== 'cancelled') throw problems.invalidTransition(b.status, status);
    if ((status === 'done' || status === 'no_show') && b.startsAt > new Date()) throw problems.conflict('ვიზიტი ჯერ არ დაწყებულა');
    const rows = await this.dbs.db.update(placeBookings).set({ status }).where(and(eq(placeBookings.groupId, b.groupId), eq(placeBookings.status, b.status))).returning();
    const row = rows.find((x) => x.id === b.id);
    if (!row) throw problems.conflict('ჩაწერა უკვე შეიცვალა. განაახლეთ გვერდი.');
    if (status === 'cancelled' && b.smsEnabled && b.customerPhone && b.startsAt > new Date()) await this.sms.enqueue(b.id, 'cancelled');
    return this.toBooking(row);
  }

  async customers(user: AuthUser, id: string, q?: string): Promise<PlaceCustomerDto[]> {
    const p = await this.own(user, id);
    const like = q ? `%${q.replace(/[%_\\]/g, '')}%` : null;
    const rows = await this.dbs.db
      .select({
        phone: placeBookings.customerPhone,
        name: sql<string | null>`(array_agg(${placeBookings.customerName} order by ${placeBookings.createdAt} desc))[1]`,
        visits: sql<number>`count(distinct ${placeBookings.groupId}) filter (where ${placeBookings.status} = 'done' or (${placeBookings.status} = 'confirmed' and ${placeBookings.endsAt} < now()))::int`,
        noShows: sql<number>`count(distinct ${placeBookings.groupId}) filter (where ${placeBookings.status} = 'no_show')::int`,
        cancelled: sql<number>`count(distinct ${placeBookings.groupId}) filter (where ${placeBookings.status} = 'cancelled')::int`,
        lastAt: sql<string>`max(${placeBookings.startsAt})`,
        nextAt: sql<string | null>`min(${placeBookings.startsAt}) filter (where ${placeBookings.status} = 'confirmed' and ${placeBookings.startsAt} > now())`,
      })
      .from(placeBookings)
      .where(and(eq(placeBookings.placeId, p.id), eq(placeBookings.kind, 'booking'), isNull(placeBookings.deletedAt), sql`${placeBookings.customerPhone} is not null`, like ? or(ilike(placeBookings.customerName, like), ilike(placeBookings.customerPhone, like)) : undefined))
      .groupBy(placeBookings.customerPhone)
      .orderBy(sql`max(${placeBookings.startsAt}) desc`)
      .limit(500);
    return rows.map((r) => ({ ...r, phone: r.phone!, lastAt: new Date(r.lastAt).toISOString(), nextAt: r.nextAt ? new Date(r.nextAt).toISOString() : null }));
  }

  // ---------- platform admin ----------

  async adminList(q: { q?: string; limit: number }): Promise<AdminPlaceRow[]> {
    const like = q.q ? `%${q.q.replace(/[%_\\]/g, '')}%` : null;
    const rows = await this.dbs.db
      .select({ p: places, ownerPhone: users.phone })
      .from(places)
      .leftJoin(users, eq(users.id, places.ownerId))
      .where(and(isNull(places.deletedAt), like ? or(ilike(places.name, like), ilike(places.slug, like), ilike(users.phone, like)) : undefined))
      .orderBy(desc(places.createdAt))
      .limit(q.limit);
    const ids = rows.map((r) => r.p.id);
    if (!ids.length) return [];
    const [booked, sms] = await Promise.all([
      this.dbs.db.select({ id: placeBookings.placeId, n: sql<number>`count(*)::int` }).from(placeBookings).where(and(inArray(placeBookings.placeId, ids), eq(placeBookings.kind, 'booking'), gte(placeBookings.createdAt, new Date(Date.now() - 30 * 86_400_000)))).groupBy(placeBookings.placeId),
      this.dbs.db.select({ id: placeSms.placeId, n: sql<number>`count(*)::int`, seg: sql<number>`sum(${placeSms.segments})::int` }).from(placeSms).where(and(inArray(placeSms.placeId, ids), eq(placeSms.status, 'sent'), gte(placeSms.createdAt, monthStart()))).groupBy(placeSms.placeId),
    ]);
    const bBy = new Map(booked.map((x) => [x.id, x.n]));
    const sBy = new Map(sms.map((x) => [x.id, x]));
    return rows.map(({ p, ownerPhone }) => {
      const access = placeAccess(p);
      return {
        id: p.id, slug: p.slug, name: p.name, category: p.category, ownerPhone, plan: p.plan, access, until: (access === 'paid' ? p.paidUntil : p.trialEndsAt)?.toISOString() ?? null,
        bookings30d: bBy.get(p.id) ?? 0, smsMonth: sBy.get(p.id)?.n ?? 0, smsSegmentsMonth: sBy.get(p.id)?.seg ?? 0, createdAt: p.createdAt.toISOString(),
      };
    });
  }

  /** Manual grant (bank transfer, gift). Card payments go through `checkout` and the Dodo webhook. */
  async setPlan(id: string, input: z.infer<typeof adminPlacePlanSchema>) {
    if (!UUID.test(id)) throw problems.notFound('ადგილი');
    const row = await this.dbs.db.transaction((tx) => this.grant(tx, id, input.plan, input.months));
    return { ok: true, plan: row.plan, paidUntil: row.paidUntil?.toISOString() ?? null };
  }

  /** Same plan: months are added to the remaining time. Other plan: the unused days are converted by price. */
  private async grant(tx: Tx, placeId: string, plan: PlacePlan, months: number) {
    const [p] = await tx.select().from(places).where(and(eq(places.id, placeId), isNull(places.deletedAt))).for('update');
    if (!p) throw problems.notFound('ადგილი');
    const now = new Date();
    let paidUntil: Date | null = null;
    if (plan !== 'free') {
      const left = p.plan !== 'free' && p.paidUntil ? Math.max(0, p.paidUntil.getTime() - now.getTime()) : 0;
      const credit = (left * PLACE_PLAN_INFO[p.plan].priceMinor) / PLACE_PLAN_INFO[plan].priceMinor;
      paidUntil = new Date(now.getTime() + credit);
      const day = paidUntil.getUTCDate();
      paidUntil.setUTCMonth(paidUntil.getUTCMonth() + months);
      if (paidUntil.getUTCDate() !== day) paidUntil.setUTCDate(0); // 31 Jan + 1 month = end of Feb, not 3 Mar
    }
    const [row] = await tx.update(places).set({ plan, paidUntil }).where(eq(places.id, p.id)).returning();
    return row!;
  }

  // ---------- plan payments (Dodo) ----------

  /** `analyticsId`: the buyer's Analytics client id when they agreed to Analytics; kept on the order so the webhook can report the purchase. */
  async checkout(user: AuthUser, id: string, input: z.infer<typeof placeCheckoutSchema>, analyticsId: string | null = null) {
    const p = await this.own(user, id);
    if (!this.dodo.configured) throw problems.conflict('ონლაინ გადახდა ჯერ არ არის ჩართული');
    await this.rate.hit(`place-checkout:${user.id}`, 10, 3600);
    const [order] = await this.dbs.db.insert(placeOrders).values({ placeId: p.id, userId: user.id, plan: input.plan, months: input.months, amountMinor: PLACE_PLAN_INFO[input.plan].priceMinor * input.months, analyticsId }).returning();
    const { sessionId, url } = await this.dodo.createCheckout({ orderId: order!.id, plan: input.plan, months: input.months }).catch(async (e: Error) => {
      this.logger.error(`dodo checkout ${order!.id}: ${e.message}`);
      await this.dbs.db.update(placeOrders).set({ status: 'failed' }).where(eq(placeOrders.id, order!.id));
      throw problems.conflict('გადახდის გვერდი ვერ გაიხსნა. სცადეთ ცოტა ხანში.');
    });
    await this.dbs.db.update(placeOrders).set({ sessionId }).where(eq(placeOrders.id, order!.id));
    await this.analytics.track(analyticsId, 'begin_checkout', { currency: 'GEL', value: order!.amountMinor / 100, plan: input.plan, months: input.months });
    return { url };
  }

  async dodoWebhook(headers: Record<string, string | string[] | undefined>, rawBody: string) {
    const e = this.dodo.verifyWebhook(headers, rawBody);
    if (!e) throw problems.unauthorized();
    // the same Dodo account also serves other products; events without our key are not ours
    if (!e.orderId || !UUID.test(e.orderId)) return { ok: true, ignored: true };
    const paid = await this.dbs.db.transaction(async (tx) => {
      const [order] = await tx.select().from(placeOrders).where(eq(placeOrders.id, e.orderId!)).for('update');
      if (!order || order.status === 'paid') return null;
      if (e.type === 'payment.succeeded') {
        await tx.update(placeOrders).set({ status: 'paid', paymentId: e.paymentId, paidAt: new Date() }).where(eq(placeOrders.id, order.id));
        await this.grant(tx, order.placeId, order.plan, order.months);
        return order;
      } else if (e.type === 'payment.failed' || e.type === 'payment.cancelled') await tx.update(placeOrders).set({ status: 'failed' }).where(eq(placeOrders.id, order.id));
      return null;
    });
    // once per order: a repeated webhook finds it paid and returns above
    if (paid) await this.analytics.track(paid.analyticsId, 'purchase', { transaction_id: paid.id, currency: 'GEL', value: paid.amountMinor / 100, plan: paid.plan, months: paid.months });
    return { ok: true };
  }
}
