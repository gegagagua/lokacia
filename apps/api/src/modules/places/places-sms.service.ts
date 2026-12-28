import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { and, eq, gt, gte, inArray, isNull, lte, placeBookings, places, placeSms, sql } from '@lokacia/db';
import { PLACE_PLAN_INFO, TRIAL_SMS, tbilisiDate, tbilisiInstant, type PlaceSmsKind } from '@lokacia/contracts';
import { ENV, type Env } from '../../config/env';
import { DbService } from '../../common/db.service';
import { QueueService } from '../../common/queue.service';
import { SMS, type SmsProvider } from '../../integrations/sms/sms';
import { smsSegments, smsText, smsWhen } from './sms-text';

type PlaceRow = typeof places.$inferSelect;
const MIN = 60_000;

export function placeAccess(p: Pick<PlaceRow, 'plan' | 'paidUntil' | 'trialEndsAt'>, now = new Date()): 'trial' | 'paid' | 'ended' {
  if (p.plan !== 'free' && p.paidUntil && p.paidUntil > now) return 'paid';
  return p.trialEndsAt > now ? 'trial' : 'ended';
}
/** Booking SMS is free for every registered place: after the trial, and without a paid plan, the free plan's monthly number applies. */
export const smsLimit = (p: PlaceRow) => ({ paid: PLACE_PLAN_INFO[p.plan].smsPerMonth, trial: TRIAL_SMS, ended: PLACE_PLAN_INFO.free.smsPerMonth })[placeAccess(p)];
export const monthStart = (now = new Date()) => tbilisiInstant(`${tbilisiDate(now).slice(0, 7)}-01`, 0);

@Injectable()
export class PlacesSmsService implements OnModuleInit {
  private readonly logger = new Logger('PlacesSms');
  constructor(
    private readonly dbs: DbService,
    private readonly queue: QueueService,
    @Inject(SMS) private readonly sms: SmsProvider,
    @Inject(ENV) private readonly env: Env,
  ) {}

  onModuleInit() {
    this.queue.register('places.sms', (d: { bookingId: string; kind: PlaceSmsKind }) => this.deliver(d.bookingId, d.kind));
    this.queue.register('places.remind', () => this.remindDue());
    this.queue.every('places.remind', 5 * MIN);
    this.queue.register('places.sms-sweep', () => this.sweep());
    this.queue.every('places.sms-sweep', 5 * MIN);
  }

  enqueue(bookingId: string, kind: PlaceSmsKind) {
    return this.queue.add('places.sms', { bookingId, kind });
  }

  /** Messages counted against this month's limit. */
  async used(placeId: string, now = new Date()) {
    const [r] = await this.dbs.db
      .select({ n: sql<number>`count(*)::int` })
      .from(placeSms)
      .where(and(eq(placeSms.placeId, placeId), inArray(placeSms.status, ['sending', 'sent']), gte(placeSms.createdAt, monthStart(now))));
    return r?.n ?? 0;
  }

  async deliver(bookingId: string, kind: PlaceSmsKind) {
    const b = await this.dbs.db.query.placeBookings.findFirst({ where: eq(placeBookings.id, bookingId) });
    const p = b && (await this.dbs.db.query.places.findFirst({ where: and(eq(places.id, b.placeId), isNull(places.deletedAt)) }));
    if (!b || !p) return;
    const toOwner = kind === 'owner_new' || kind === 'owner_cancelled';
    const to = toOwner ? p.phone : b.customerPhone;
    if (!to) return;
    // the booking may have changed while the job waited in the queue
    const wantsCancelled = kind === 'cancelled' || kind === 'owner_cancelled';
    if ((b.status === 'cancelled') !== wantsCancelled) return;
    const body = smsText(kind, { place: p.name, when: smsWhen(b.startsAt), link: `${this.env.APP_URL}/b/${b.token}`, panel: `${this.env.APP_URL}/panel` });

    // Claim the (booking, kind) row under a per-place lock: no duplicates on retries, and the limit cannot be overrun.
    const claim = await this.dbs.db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${p.id}, 0))`);
      const existing = await tx.query.placeSms.findFirst({ where: and(eq(placeSms.bookingId, b.id), eq(placeSms.kind, kind)) });
      if (existing && existing.status !== 'failed') return null;
      const [r] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(placeSms)
        .where(and(eq(placeSms.placeId, p.id), inArray(placeSms.status, ['sending', 'sent']), gte(placeSms.createdAt, monthStart())));
      const over = (r?.n ?? 0) >= smsLimit(p);
      const values = { placeId: p.id, bookingId: b.id, kind, to, segments: smsSegments(body), status: over ? ('over_limit' as const) : ('sending' as const), error: null };
      const [row] = existing ? await tx.update(placeSms).set(values).where(eq(placeSms.id, existing.id)).returning() : await tx.insert(placeSms).values(values).returning();
      return over ? null : row!;
    });
    if (!claim) return;
    try {
      const { id } = await this.sms.send(to, body, `lokacia-${claim.id}`);
      await this.dbs.db.update(placeSms).set({ status: 'sent', providerId: id || null }).where(eq(placeSms.id, claim.id));
    } catch (e) {
      await this.dbs.db.update(placeSms).set({ status: 'failed', error: (e as Error).message.slice(0, 300) }).where(eq(placeSms.id, claim.id));
      this.logger.warn(`sms ${kind} for booking ${b.id} failed: ${(e as Error).message}`);
      throw e; // the queue retries; the idempotency key keeps a retry from sending twice
    }
  }

  /**
   * Safety net for a restart or a gateway outage: for one hour after the booking, resend what failed or never left.
   * The unique (booking, kind) row and the idempotency key keep this from sending twice.
   */
  async sweep(now = new Date()) {
    const since = new Date(now.getTime() - 60 * MIN);
    const settled = new Date(now.getTime() - 2 * MIN);
    const stuck = await this.dbs.db
      .update(placeSms)
      .set({ status: 'failed', error: 'interrupted' })
      .where(and(eq(placeSms.status, 'sending'), gte(placeSms.createdAt, since), lte(placeSms.updatedAt, settled)))
      .returning({ bookingId: placeSms.bookingId, kind: placeSms.kind });
    const failed = await this.dbs.db.select({ bookingId: placeSms.bookingId, kind: placeSms.kind }).from(placeSms).where(and(eq(placeSms.status, 'failed'), gte(placeSms.createdAt, since), lte(placeSms.updatedAt, settled)));
    const missing = await this.dbs.db
      .selectDistinctOn([placeBookings.groupId], { bookingId: placeBookings.id })
      .from(placeBookings)
      .where(
        and(
          eq(placeBookings.source, 'online'), eq(placeBookings.status, 'confirmed'), gte(placeBookings.createdAt, since), lte(placeBookings.createdAt, settled),
          sql`not exists (select 1 from place_sms m join place_bookings g on g.id = m.booking_id where g.group_id = ${placeBookings.groupId} and m.kind = 'confirm')`,
        ),
      );
    const jobs = [...stuck, ...failed, ...missing.map((m) => ({ ...m, kind: 'confirm' as const }))];
    for (const j of new Map(jobs.map((x) => [`${x.bookingId}:${x.kind}`, x])).values()) await this.enqueue(j.bookingId, j.kind);
    return jobs.length;
  }

  /** Every 5 minutes: bookings entering their reminder window. Skips ones made inside the window (the confirmation is recent enough). */
  async remindDue(now = new Date()) {
    const due = await this.dbs.db
      .select({ id: placeBookings.id, groupId: placeBookings.groupId, createdAt: placeBookings.createdAt, startsAt: placeBookings.startsAt, smsEnabled: placeBookings.smsEnabled, remindHours: places.remindHours })
      .from(placeBookings)
      .innerJoin(places, eq(places.id, placeBookings.placeId))
      .where(
        and(
          eq(placeBookings.status, 'confirmed'),
          eq(placeBookings.kind, 'booking'),
          isNull(placeBookings.remindedAt),
          isNull(places.deletedAt),
          gt(places.remindHours, 0),
          gt(placeBookings.startsAt, new Date(now.getTime() + 15 * MIN)),
          lte(placeBookings.startsAt, sql`${now.toISOString()}::timestamptz + make_interval(hours => ${places.remindHours})`),
        ),
      )
      .orderBy(placeBookings.groupId, placeBookings.id)
      .limit(500);
    let sent = 0;
    const groups = new Set<string>();
    for (const b of due) {
      const claimed = await this.dbs.db.update(placeBookings).set({ remindedAt: now }).where(and(eq(placeBookings.id, b.id), isNull(placeBookings.remindedAt))).returning({ id: placeBookings.id });
      const bookedInsideWindow = b.startsAt.getTime() - b.createdAt.getTime() < b.remindHours * 60 * MIN;
      if (!claimed.length || !b.smsEnabled || bookedInsideWindow || groups.has(b.groupId)) continue;
      groups.add(b.groupId); // one reminder for five PCs
      await this.enqueue(b.id, 'reminder');
      sent++;
    }
    return sent;
  }
}
