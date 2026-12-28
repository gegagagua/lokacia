import { createHmac } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { and, eq, listedPlaces, placeBookings, placeOrders, places, placeSms, sql } from '@lokacia/db';
import { addDays, computeSlots, tbilisiDate, tbilisiInstant, weekdayIndex, type PlaceOwnerDto, type PlacePublicDto } from '@lokacia/contracts';
import { PlacesSmsService } from '../src/modules/places/places-sms.service';
import { smsSegments, smsText } from '../src/modules/places/sms-text';
import { ANALYTICS } from '../src/integrations/analytics/analytics';
import type { MockAnalytics } from '../src/integrations/analytics/analytics.mock';
import { SMS } from '../src/integrations/sms/sms';
import type { MockSms } from '../src/integrations/sms/sms.mock';
import { createApp, loginAs, PHONES } from './helpers';

const allDay = Array.from({ length: 7 }, () => ({ from: 600, to: 1200 }));
const day = addDays(tbilisiDate(new Date()), 3);
const at = (date: string, minutes: number) => tbilisiInstant(date, minutes).toISOString();
let n = 0;
const phone = () => `+99557700${String(1000 + n++)}`;
let ipN = 0;

describe('booking platform', () => {
  let ctx: Awaited<ReturnType<typeof createApp>>;
  let owner: Awaited<ReturnType<typeof loginAs>>;
  let sms: MockSms;
  beforeAll(async () => {
    ctx = await createApp();
    owner = await loginAs(ctx.app, PHONES.owner);
    sms = ctx.app.get<MockSms>(SMS);
  });
  afterAll(async () => ctx.app.close());
  afterEach(async () => {
    vi.restoreAllMocks();
    // an account may own at most 10 places
    await ctx.db.update(places).set({ deletedAt: new Date(), active: false }).where(sql`${places.slug} like 'test-%'`);
  });

  const create = async (over: object = {}) => {
    const r = await owner.post('/v1/my/places').send({
      name: 'ტესტი', slug: `test-${Date.now().toString(36)}-${n++}`, category: 'salon', phone: '555123456', address: 'თბილისი, ქუჩა 1', hours: allDay, resources: ['ა', 'ბ'],
      services: [{ name: 'შეჭრა', durationMin: 60, priceMinor: 5000 }], ...over,
    });
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    return r.body as PlaceOwnerDto;
  };
  const book = (slug: string, body: object) => ctx.http().post(`/v1/places/by-slug/${slug}/bookings`).set('cf-connecting-ip', `10.0.0.${ipN++ % 250}`).send({ name: 'სტუმარი', phone: phone(), ...body });

  it('creates a page, shows free times, books, texts client and owner, cancels by link', async () => {
    const p = await create();
    expect(p).toMatchObject({ access: 'trial', bookable: true, smsLimit: 50 });
    const pub = (await ctx.http().get(`/v1/places/by-slug/${p.slug}`)).body as PlacePublicDto & { ownerId?: string };
    expect(pub.services).toHaveLength(1);
    expect(pub.ownerId).toBeUndefined();
    const url = `/v1/places/by-slug/${p.slug}/slots?serviceId=${p.services[0]!.id}&date=${day}`;
    const slots = (await ctx.http().get(url)).body.slots as { time: string; free: number }[];
    expect(slots[0]).toMatchObject({ time: '10:00', free: 2 });
    expect(slots.at(-1)!.time).toBe('19:00');

    const to = phone();
    const b = await book(p.slug, { serviceId: p.services[0]!.id, startsAt: at(day, 600), phone: to });
    expect(b.status).toBe(201);
    expect(b.body).toMatchObject({ status: 'confirmed', canCancel: true, priceMinor: 5000 });
    await ctx.queue.drain();
    expect(sms.outbox.filter((m) => m.to === to).map((m) => m.text)).toEqual([expect.stringContaining(`/b/${b.body.token}`)]);
    expect(sms.outbox.some((m) => m.to === '+995555123456' && m.text.startsWith('ახალი ჩაწერა'))).toBe(true);

    const cancelled = await ctx.http().post(`/v1/places/bookings/${b.body.token}/cancel`).send({});
    expect(cancelled.body.status).toBe('cancelled');
    expect((await ctx.http().post(`/v1/places/bookings/${b.body.token}/cancel`).send({})).status).toBe(409);
    expect((await ctx.http().get(url)).body.slots[0].free).toBe(2);
    expect((await ctx.http().get('/v1/places/bookings/aaaaaaaaaaaa')).status).toBe(404);
  });

  it('lists show the lowest price of the place, on the map too', async () => {
    const p = await create({ lat: 41.71, lng: 44.79 });
    for (const url of ['/v1/places/pins', '/v1/places?limit=60']) {
      const row = ((await ctx.http().get(url)).body as { slug: string; fromMinor: number | null }[]).find((x) => x.slug === p.slug);
      // the home page list needs the route point and the number to call
      expect(row, url).toMatchObject({ fromMinor: 5000, lat: 41.71, lng: 44.79, phone: expect.stringMatching(/^\+995/) });
    }
  });

  it('directory entries are listed and pinned after the places with a page, without a page of their own', async () => {
    const p = await create({ category: 'education', lat: 41.71, lng: 44.79 });
    const [e] = await ctx.db.insert(listedPlaces).values({ name: `ცნობარი ${Date.now()}`, category: 'education', phone: '+995555000111', address: 'ქუჩა 2, თბილისი', lat: 41.72, lng: 44.78, source: 'test', sort: -1 }).returning();
    for (const url of ['/v1/places/pins', '/v1/places?limit=60&category=education']) {
      const all = (await ctx.http().get(url)).body as { id: string; slug: string | null }[];
      expect(all.find((x) => x.id === e!.id), url).toMatchObject({ slug: null, name: e!.name, phone: '+995555000111', lat: 41.72, lng: 44.78, fromMinor: null, photo: null });
      // every place that has its own page is ahead of every directory entry
      expect(all.findIndex((x) => x.slug === null), url).toBeGreaterThan(all.map((x) => x.slug !== null).lastIndexOf(true));
    }
    // the home map opens on the entry marked as main; an entry whose Google Maps id is known links to its own card there
    await ctx.db.update(listedPlaces).set({ main: true, mapRef: '12345' }).where(eq(listedPlaces.id, e!.id));
    expect(((await ctx.http().get('/v1/places?limit=60&category=education')).body as { id: string; mapUrl?: string }[]).find((x) => x.id === e!.id)?.mapUrl).toBe('https://www.google.com/maps?cid=12345');
    expect(((await ctx.http().get('/v1/places/pins')).body as { id: string; main?: boolean }[]).filter((x) => x.main).map((x) => x.id)).toContain(e!.id);
    expect(((await ctx.http().get('/v1/places?limit=60&category=auto')).body as { id: string }[]).some((x) => x.id === e!.id)).toBe(false);
    expect(((await ctx.http().get('/v1/places?limit=1&category=education')).body as { slug: string | null }[]).map((x) => x.slug)).toEqual([p.slug]);
    await ctx.db.update(listedPlaces).set({ deletedAt: new Date() }).where(eq(listedPlaces.id, e!.id));
    expect(((await ctx.http().get('/v1/places/pins')).body as { id: string }[]).some((x) => x.id === e!.id)).toBe(false);
  });

  it('never double-books: 12 simultaneous requests for 2 chairs give exactly 2 bookings', async () => {
    const p = await create();
    const began = Date.now();
    const rs = await Promise.all(Array.from({ length: 12 }, () => book(p.slug, { serviceId: p.services[0]!.id, startsAt: at(day, 720) })));
    expect(rs.map((r) => r.status).sort()).toEqual([201, 201, ...Array.from({ length: 10 }, () => 409)]);
    expect(Date.now() - began, 'nobody waits for a database deadlock to be broken').toBeLessThan(5000);
    // the database itself refuses an overlap, whoever writes it
    const [row] = await ctx.db.select().from(placeBookings).where(and(eq(placeBookings.placeId, p.id), eq(placeBookings.status, 'confirmed')));
    const { id: _id, token: _t, ...copy } = row!;
    await expect(ctx.db.insert(placeBookings).values({ ...copy, token: 'x'.repeat(12) })).rejects.toThrow();
  });

  it('refuses times that are not on offer', async () => {
    const p = await create();
    const serviceId = p.services[0]!.id;
    for (const startsAt of [at(day, 540), at(day, 1170), at(day, 607), at(addDays(day, -10), 720), at(addDays(day, 60), 720)]) expect((await book(p.slug, { serviceId, startsAt })).status).toBe(409);
    expect((await book(p.slug, { serviceId, startsAt: at(day, 720), units: 2 })).status).toBe(400);
    expect((await book(p.slug, { serviceId, startsAt: at(day, 720), phone: '12' })).status).toBe(422);
  });

  it('internet cafe: friends take several PCs at once, all or nothing, and cancel together', async () => {
    const p = await create({ category: 'internet_cafe', hours: Array.from({ length: 7 }, () => ({ from: 0, to: 1440 })), resources: ['PC 1', 'PC 2', 'PC 3', 'PC 4'], services: [{ name: 'PC', durationMin: 60, priceMinor: 400, mode: 'hourly' }] });
    const body = { serviceId: p.services[0]!.id, startsAt: at(day, 1380), units: 3 }; // 23:00 to 02:00
    const five = await book(p.slug, { ...body, seats: 5 });
    expect(five.status).toBe(409);
    const three = await book(p.slug, { ...body, seats: 3 });
    expect(three.body).toMatchObject({ seats: 3, priceMinor: 3600 });
    expect((await book(p.slug, { ...body, seats: 2 })).status).toBe(409);
    const list = () => owner.get(`/v1/my/places/${p.id}/bookings?from=${day}&to=${day}`).then((r) => r.body as { status: string }[]);
    expect((await list()).filter((b) => b.status === 'confirmed')).toHaveLength(3);
    await ctx.http().post(`/v1/places/bookings/${three.body.token}/cancel`).send({});
    expect((await list()).filter((b) => b.status === 'confirmed')).toHaveLength(0);
    // competing groups: 4 PCs, three groups of 2 → exactly two groups fit
    const rs = await Promise.all([1, 2, 3].map(() => book(p.slug, { ...body, seats: 2 })));
    expect(rs.map((r) => r.status).sort()).toEqual([201, 201, 409]);
  });

  it('cottage: nights between check-in and check-out, same-day turnover allowed, overlap refused', async () => {
    const p = await create({ category: 'cottage', resources: ['სახლი'], services: [{ name: 'სახლი', durationMin: 1440, priceMinor: 30000, mode: 'daily' }] });
    const serviceId = p.services[0]!.id;
    const a = await book(p.slug, { serviceId, startsAt: at(day, 840), units: 2 });
    expect(a.body).toMatchObject({ daily: true, priceMinor: 60000, endsAt: at(addDays(day, 2), 720) });
    expect((await book(p.slug, { serviceId, startsAt: at(addDays(day, 1), 840), units: 1 })).status).toBe(409);
    expect((await book(p.slug, { serviceId, startsAt: at(addDays(day, 2), 840), units: 1 })).status).toBe(201);
    const { nights } = (await ctx.http().get(`/v1/places/by-slug/${p.slug}/nights?serviceId=${serviceId}&from=${day}&days=5`)).body;
    expect(nights.map((x: { resourceIds: string[] }) => x.resourceIds.length)).toEqual([0, 0, 0, 1, 1]);
  });

  it("another account cannot see or change someone's place; only admins list all", async () => {
    const p = await create();
    const other = await loginAs(ctx.app, PHONES.tenant);
    for (const r of [
      () => other.get(`/v1/my/places/${p.id}`), () => other.patch(`/v1/my/places/${p.id}`).send({ name: 'ჩემი' }), () => other.get(`/v1/my/places/${p.id}/customers`), () => other.get(`/v1/my/places/${p.id}/bookings?from=${day}&to=${day}`),
      () => other.post(`/v1/my/places/${p.id}/resources`).send({ name: 'x' }), () => other.delete(`/v1/my/places/${p.id}/services/${p.services[0]!.id}`), () => other.post(`/v1/my/places/${p.id}/checkout`).send({ plan: 'standard', months: 1 }),
    ]) expect((await r()).status).toBe(404);
    expect((await ctx.http().get('/v1/my/places')).status).toBe(401);
    expect((await owner.get('/v1/admin/places')).status).toBe(403);
    expect((await owner.post(`/v1/admin/places/${p.id}/plan`).send({ plan: 'business', months: 12 })).status).toBe(403);
    // a resource id from another place is not accepted either
    const q = await create();
    expect((await owner.post(`/v1/my/places/${p.id}/bookings`).send({ kind: 'block', resourceId: q.resources[0]!.id, startsAt: at(day, 600), durationMin: 60 })).status).toBe(404);
  });

  it('addresses are unique, reserved words and business-type pages are refused, limits hold', async () => {
    const p = await create();
    const base = { name: 'სხვა', category: 'salon', phone: '555123456', address: 'ქუჩა 1', resources: ['ა'], services: [{ name: 'ს', durationMin: 30, priceMinor: null }] };
    expect((await owner.post('/v1/my/places').send({ ...base, slug: p.slug })).status).toBe(409);
    expect((await owner.post('/v1/my/places').send({ ...base, slug: 'panel' })).status).toBe(422);
    expect((await owner.post('/v1/my/places').send({ ...base, slug: 'cafe' })).status).toBe(409);
    expect((await owner.patch(`/v1/my/places/${p.id}`).send({ photos: ['javascript:alert(1)'] })).status).toBe(422);
    await ctx.db.update(places).set({ plan: 'standard', paidUntil: new Date(Date.now() + 864e5) }).where(eq(places.id, p.id));
    const codes = [];
    for (let i = 0; i < 4; i++) codes.push((await owner.post(`/v1/my/places/${p.id}/resources`).send({ name: `r${i}` })).status);
    expect(codes).toEqual([201, 201, 201, 409]);
  });

  it('expired trial: page stays, online booking stops, booking SMS stays', async () => {
    const p = await create();
    await ctx.db.update(places).set({ trialEndsAt: new Date(Date.now() - 1000) }).where(eq(places.id, p.id));
    expect((await ctx.http().get(`/v1/places/by-slug/${p.slug}`)).body.bookable).toBe(false);
    expect((await book(p.slug, { serviceId: p.services[0]!.id, startsAt: at(day, 720) })).status).toBe(409);
    // booking SMS stays free for every registered place: an entry the owner writes in the calendar still texts the client
    expect((await owner.get(`/v1/my/places/${p.id}`)).body).toMatchObject({ access: 'ended', smsLimit: 50 });
    const to = phone();
    const m = await owner.post(`/v1/my/places/${p.id}/bookings`).send({ kind: 'booking', resourceId: p.resources[0]!.id, serviceId: p.services[0]!.id, startsAt: at(day, 720), durationMin: 60, name: 'ნანა', phone: to, sms: true });
    expect(m.status, JSON.stringify(m.body)).toBe(201);
    await ctx.queue.drain();
    expect(sms.outbox.filter((x) => x.to === to)).toHaveLength(1);
  });

  it('SMS: monthly limit stops sending but not booking; reminders go once; failures are retried', async () => {
    const svc = ctx.app.get(PlacesSmsService);
    const p = await create({ ownerSms: false });
    await owner.patch(`/v1/my/places/${p.id}`).send({ ownerSms: false });
    const to = phone();
    const b = await book(p.slug, { serviceId: p.services[0]!.id, startsAt: at(day, 720), phone: to });
    await ctx.queue.drain();
    const mine = () => sms.outbox.filter((m) => m.to === to).length;
    expect(mine()).toBe(1);
    const before = new Date(new Date(b.body.startsAt).getTime() - 23 * 3600_000);
    await svc.remindDue(before);
    await svc.remindDue(before);
    await ctx.queue.drain();
    expect(mine()).toBe(2);

    // gateway down → row is "failed"; the sweep sends it later, once
    const to2 = phone();
    vi.spyOn(sms, 'send').mockRejectedValueOnce(new Error('gateway down'));
    await book(p.slug, { serviceId: p.services[0]!.id, startsAt: at(day, 840), phone: to2 });
    await ctx.queue.drain();
    expect(sms.outbox.some((m) => m.to === to2)).toBe(false);
    await svc.sweep(new Date(Date.now() + 5 * 60_000));
    await svc.sweep(new Date(Date.now() + 5 * 60_000));
    await ctx.queue.drain();
    expect(sms.outbox.filter((m) => m.to === to2)).toHaveLength(1);

    await ctx.db.execute(sql`insert into place_sms (id, place_id, booking_id, kind, "to", status) select gen_random_uuid(), ${p.id}, gen_random_uuid(), 'confirm', 'x', 'sent' from generate_series(1, 50)`);
    const to3 = phone();
    expect((await book(p.slug, { serviceId: p.services[0]!.id, startsAt: at(day, 960), phone: to3 })).status).toBe(201);
    await ctx.queue.drain();
    expect(sms.outbox.some((m) => m.to === to3)).toBe(false);
    expect((await ctx.db.select().from(placeSms).where(eq(placeSms.to, to3)))[0]!.status).toBe('over_limit');
  });

  it('visitor text never reaches an SMS and Georgian messages stay within 3 parts', () => {
    const v = { place: 'ძალიან გრძელი სახელის მქონე სილამაზის სალონი თბილისში', when: '25 დეკ, 15:00', link: 'https://lokacia.ge/b/AbCdEfGhIjKl', panel: 'https://lokacia.ge/panel' };
    for (const k of ['confirm', 'reminder', 'cancelled', 'owner_new', 'owner_cancelled'] as const) expect(smsSegments(smsText(k, v))).toBeLessThanOrEqual(3);
    expect([smsSegments('a'.repeat(160)), smsSegments('a'.repeat(161)), smsSegments('ა'.repeat(70)), smsSegments('ა'.repeat(71))]).toEqual([1, 2, 1, 2]);
  });

  it('owner: manual entry, block, no-show, customers', async () => {
    const p = await create();
    const [r1] = p.resources;
    const url = `/v1/my/places/${p.id}/bookings`;
    const past = new Date(Date.now() - 2 * 3600_000).toISOString();
    const m = await owner.post(url).send({ kind: 'booking', resourceId: r1!.id, serviceId: p.services[0]!.id, startsAt: past, durationMin: 60, name: 'ნანა', phone: '599111222' });
    expect(m.status).toBe(201);
    expect((await owner.post(url).send({ kind: 'block', resourceId: r1!.id, startsAt: past, durationMin: 30 })).status).toBe(409);
    expect((await owner.post(url).send({ kind: 'booking', resourceId: r1!.id, startsAt: at(day, 600), durationMin: 60 })).status).toBe(422);
    expect((await owner.post(`${url}/${m.body.id}/status`).send({ status: 'no_show' })).body.status).toBe('no_show');
    expect((await owner.get(`/v1/my/places/${p.id}/customers`)).body).toEqual([expect.objectContaining({ phone: '+995599111222', name: 'ნანა', noShows: 1, visits: 0 })]);
    const future = await owner.post(url).send({ kind: 'booking', resourceId: r1!.id, startsAt: at(day, 600), durationMin: 60, name: 'ნანა' });
    expect((await owner.post(`${url}/${future.body.id}/status`).send({ status: 'done' })).status).toBe(409);
    expect((await owner.delete(`/v1/my/places/${p.id}/resources/${r1!.id}`)).status).toBe(409);
  });

  describe('Dodo payments', () => {
    const sign = (body: string, over: { secret?: string; ts?: number } = {}) => {
      const ts = String(over.ts ?? Math.floor(Date.now() / 1000));
      const key = Buffer.from((over.secret ?? process.env.DODO_WEBHOOK_SECRET!).replace('whsec_', ''), 'base64');
      return { 'webhook-id': 'evt', 'webhook-timestamp': ts, 'webhook-signature': `v1,${createHmac('sha256', key).update(`evt.${ts}.${body}`).digest('base64')}`, 'content-type': 'application/json' };
    };
    const hook = (body: string, headers: Record<string, string>) => ctx.http().post('/v1/places/webhooks/dodo').set(headers).send(body);

    it('opens checkout with our own metadata key; only a signed event activates the plan, once', async () => {
      const p = await create();
      const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ session_id: 's1', checkout_url: 'https://checkout.dodopayments.com/s1' }), { status: 200 }));
      const c = await owner.post(`/v1/my/places/${p.id}/checkout`).send({ plan: 'standard', months: 3 });
      expect(c.body.url).toBe('https://checkout.dodopayments.com/s1');
      const sent = JSON.parse(String(f.mock.calls[0]![1]!.body));
      expect(sent.product_cart).toEqual([{ product_id: 'pdt_standard', quantity: 3 }]);
      expect(sent.metadata.order_id).toBeUndefined(); // Sendivos on the same Dodo account reads that key
      f.mockRestore();

      const body = JSON.stringify({ type: 'payment.succeeded', data: { payment_id: `pay_${p.id}`, metadata: sent.metadata } });
      expect((await hook(body, { 'content-type': 'application/json' })).status).toBe(401);
      expect((await hook(body, sign(body, { secret: 'whsec_d3Jvbmc=' }))).status).toBe(401);
      expect((await hook(body, sign(body, { ts: Math.floor(Date.now() / 1000) - 3600 }))).status).toBe(401);
      expect((await owner.get(`/v1/my/places/${p.id}`)).body.access).toBe('trial');

      expect((await hook(body, sign(body))).status).toBe(200);
      const first = (await owner.get(`/v1/my/places/${p.id}`)).body as PlaceOwnerDto;
      expect(first).toMatchObject({ access: 'paid', plan: 'standard', smsLimit: 200 });
      const days = (new Date(first.paidUntil!).getTime() - Date.now()) / 864e5;
      expect(days).toBeGreaterThan(88);
      expect(days).toBeLessThan(93);
      await hook(body, sign(body)); // Dodo redelivers
      expect((await owner.get(`/v1/my/places/${p.id}`)).body.paidUntil).toBe(first.paidUntil);
      expect((await ctx.db.select().from(placeOrders).where(eq(placeOrders.placeId, p.id)))[0]!.status).toBe('paid');
      const foreign = JSON.stringify({ type: 'payment.succeeded', data: { metadata: { order_id: '12' } } });
      expect((await hook(foreign, sign(foreign))).body.ignored).toBe(true);
    });

    it('reports the owner funnel to Analytics only for a visitor who agreed, and a purchase once', async () => {
      const analytics = ctx.app.get<MockAnalytics>(ANALYTICS);
      const mine = (id: string) => analytics.sent.filter((x) => x.clientId === id).map((x) => x.event);
      // no `_ga` cookie = no consent = nothing leaves
      const before = analytics.sent.length;
      await create();
      await ctx.queue.drain();
      expect(analytics.sent).toHaveLength(before);

      const id = `${Date.now()}.1700000000`;
      owner.jar.setCookie(`_ga=GA1.1.${id}`, '127.0.0.1', '/');
      const p = await create({ category: 'barber' });
      const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ session_id: 's2', checkout_url: 'https://checkout.dodopayments.com/s2' }), { status: 200 }));
      await owner.post(`/v1/my/places/${p.id}/checkout`).send({ plan: 'business', months: 1 });
      const sent = JSON.parse(String(f.mock.calls[0]![1]!.body));
      f.mockRestore();
      const body = JSON.stringify({ type: 'payment.succeeded', data: { payment_id: `pay_${p.id}`, metadata: sent.metadata } });
      await hook(body, sign(body));
      await hook(body, sign(body)); // Dodo redelivers
      await ctx.queue.drain();
      owner.jar.setCookie('_ga=; Max-Age=0', '127.0.0.1', '/');
      expect(mine(id)).toEqual(['place_created', 'begin_checkout', 'purchase']);
      expect(analytics.sent.find((x) => x.clientId === id && x.event === 'purchase')!.params).toMatchObject({ currency: 'GEL', value: 79, plan: 'business', months: 1 });
      expect(analytics.sent.find((x) => x.clientId === id && x.event === 'place_created')!.params).toEqual({ category: 'barber' });
    });
  });

  it('slot maths: closing after midnight and closed days', () => {
    const base = { durationMin: 60, stepMin: 60, resourceIds: ['r'], busy: [], now: new Date('2026-01-01T00:00:00Z'), minNoticeMin: 0, maxDaysAhead: 30 };
    const hours = Array.from({ length: 7 }, () => null) as ({ from: number; to: number } | null)[];
    hours[weekdayIndex('2026-01-09')] = { from: 1200, to: 120 };
    const s = computeSlots({ ...base, date: '2026-01-09', hours });
    expect(s.map((x) => x.time)).toEqual(['20:00', '21:00', '22:00', '23:00', '00:00', '01:00']);
    expect(s.at(-1)).toMatchObject({ nextDay: true, startsAt: '2026-01-09T21:00:00.000Z' });
    expect(computeSlots({ ...base, date: '2026-01-10', hours })).toEqual([]);
  });
});
