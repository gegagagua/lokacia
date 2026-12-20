import { randomBytes } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { addDays, stayRange, tbilisiDate, tbilisiInstant, type WeekHours } from '@lokacia/contracts';
import type { Tx } from '../client';
import { createDb } from '../client';
import { DATABASE_URL } from '../env';
import { newId } from '../schema/_common';
import * as s from '../schema/index';

const week = (from: number, to: number, off: number[] = []): WeekHours => Array.from({ length: 7 }, (_, i) => (off.includes(i) ? null : { from, to }));
const token = () => randomBytes(9).toString('base64url');
export const DEMO_PLACE_SLUGS = ['demo-salon', 'demo-cafe', 'demo-cottage'];

/** Three demo businesses, one per priority category. All names, phones and addresses are invented. */
export async function seedPlaces(tx: Tx, ownerId: string) {
  const today = tbilisiDate(new Date());
  const trialEndsAt = new Date(Date.now() + 14 * 86_400_000);
  const paidUntil = new Date(Date.now() + 365 * 86_400_000);
  const base = { ownerId, trialEndsAt, plan: 'business' as const, paidUntil, phone: '+995500000003' };
  const [salon, cafe, cottage] = await tx
    .insert(s.places)
    .values([
      { ...base, slug: DEMO_PLACE_SLUGS[0]!, name: 'სალონი ნიავი', category: 'salon', about: 'თმა, მანიკური და მაკიაჟი ვაკეში. მოდით დანიშნულ დროს, ლოდინი არ მოგიწევთ.', address: 'თბილისი, ჭავჭავაძის გამზირი 33', lat: 41.7098, lng: 44.7601, directions: 'შესასვლელი ეზოდან, თაღის მარჯვნივ. ზარი „სალონი“.', parking: 'ეზოში 4 უფასო ადგილია.', instagram: 'demo', hours: week(600, 1200, [6]) },
      { ...base, slug: DEMO_PLACE_SLUGS[1]!, name: 'არენა 24', category: 'internet_cafe', about: '12 სათამაშო კომპიუტერი და 2 პლეისტეიშენი. ღიაა მთელი დღე-ღამე.', address: 'თბილისი, პეკინის ქუჩა 14', lat: 41.7272, lng: 44.7715, directions: 'სარდაფი, კიბე აფთიაქის გვერდით.', parking: null, hours: week(0, 1440), minNoticeMin: 0 },
      { ...base, slug: DEMO_PLACE_SLUGS[2]!, name: 'კოტეჯები ნაძვნარი', category: 'cottage', about: 'ორი კერძო სახლი ტყის პირას, საკუთარი ეზოთი, ბუხრითა და მაყლით.', address: 'ბაკურიანი, დიდველის ქუჩა 8', lat: 41.7497, lng: 43.5292, directions: 'დიდველის საბაგიროდან 600 მეტრი, ხის ჭიშკარი.', parking: 'თითო სახლთან 2 მანქანა ეტევა.', hours: week(0, 1440), maxDaysAhead: 120 },
    ])
    .returning();
  const res = await tx
    .insert(s.placeResources)
    .values([
      ...['ნინო', 'მარიამი', 'ანა'].map((name, sort) => ({ placeId: salon!.id, name, sort })),
      ...Array.from({ length: 12 }, (_, i) => ({ placeId: cafe!.id, name: `PC ${i + 1}`, sort: i })),
      ...[1, 2].map((n) => ({ placeId: cafe!.id, name: `PS ${n}`, sort: 20 + n })),
      ...['დიდი სახლი', 'პატარა სახლი'].map((name, sort) => ({ placeId: cottage!.id, name, sort })),
    ])
    .returning();
  const of = (placeId: string) => res.filter((r) => r.placeId === placeId);
  const hair = of(salon!.id).slice(0, 2).map((r) => r.id);
  const nails = [of(salon!.id)[2]!.id];
  const pcs = of(cafe!.id).filter((r) => r.name.startsWith('PC')).map((r) => r.id);
  const ps = of(cafe!.id).filter((r) => r.name.startsWith('PS')).map((r) => r.id);
  const houses = of(cottage!.id).map((r) => r.id);
  const services = await tx
    .insert(s.placeServices)
    .values([
      { placeId: salon!.id, name: 'თმის შეჭრა', durationMin: 60, priceMinor: 5000, resourceIds: hair, sort: 0 },
      { placeId: salon!.id, name: 'თმის შეღებვა', durationMin: 150, priceMinor: 18000, resourceIds: hair, sort: 1 },
      { placeId: salon!.id, name: 'მანიკური გელით', durationMin: 90, priceMinor: 6000, resourceIds: nails, sort: 2 },
      { placeId: cafe!.id, name: 'სათამაშო კომპიუტერი', durationMin: 60, priceMinor: 400, mode: 'hourly' as const, maxUnits: 10, resourceIds: pcs, sort: 0 },
      { placeId: cafe!.id, name: 'პლეისტეიშენი', durationMin: 60, priceMinor: 1000, mode: 'hourly' as const, maxUnits: 6, resourceIds: ps, sort: 1 },
      { placeId: cottage!.id, name: 'დიდი სახლი, 8 სტუმრამდე', durationMin: 1440, priceMinor: 45000, mode: 'daily' as const, maxUnits: 14, resourceIds: [houses[0]!], sort: 0 },
      { placeId: cottage!.id, name: 'პატარა სახლი, 4 სტუმრამდე', durationMin: 1440, priceMinor: 28000, mode: 'daily' as const, maxUnits: 14, resourceIds: [houses[1]!], sort: 1 },
    ])
    .returning();
  const service = (name: string) => services.find((x) => x.name.startsWith(name))!;
  const rows: (typeof s.placeBookings.$inferInsert)[] = [];
  const add = (svc: (typeof services)[number], resourceId: string, startsAt: Date, endsAt: Date, customerName: string, n: number) =>
    rows.push({ placeId: svc.placeId, resourceId, groupId: newId(), serviceId: svc.id, source: 'online', startsAt, endsAt, serviceName: svc.name, priceMinor: svc.priceMinor, customerName, customerPhone: `+99555500${String(1000 + n)}`, token: token(), smsEnabled: false });
  const visit = (svc: (typeof services)[number], resourceId: string, day: number, minute: number, name: string, n: number, units = 1) => {
    const from = tbilisiInstant(addDays(today, day), minute);
    add(svc, resourceId, from, new Date(from.getTime() + svc.durationMin * units * 60_000), name, n);
  };
  for (const day of [0, 1, 2]) {
    visit(service('თმის შეჭრა'), hair[0]!, day, 660, 'სალომე', 1);
    visit(service('თმის შეღებვა'), hair[1]!, day, 720, 'თამარ', 2);
    visit(service('მანიკური'), nails[0]!, day, 840, 'ეკა', 3);
    for (let i = 0; i < 5; i++) visit(service('სათამაშო'), pcs[i]!, day, 1080, 'გიორგი', 4, 3);
  }
  const stay = stayRange(addDays(today, 4), 3, 840, 720);
  add(service('დიდი სახლი'), houses[0]!, stay.startsAt, stay.endsAt, 'დავით', 5);
  await tx.insert(s.placeBookings).values(rows);
}

/** `pnpm --filter @lokacia/db seed:places`: add or refresh only the demo places in an existing development database. */
if (require.main === module) {
  void (async () => {
    if (process.env.NODE_ENV === 'production') throw new Error('refusing to seed demo places in production');
    const { db, client } = createDb(DATABASE_URL, { max: 1 });
    await db.transaction(async (tx) => {
      const owner = await tx.query.users.findFirst({ where: eq(s.users.phone, '+995500000003') });
      if (!owner) throw new Error('demo owner not found: run the main seed first');
      const old = (await tx.select({ id: s.places.id }).from(s.places).where(inArray(s.places.slug, DEMO_PLACE_SLUGS))).map((p) => p.id);
      if (old.length) {
        for (const t of [s.placeBookings, s.placeSms, s.placeServices, s.placeResources]) await tx.delete(t).where(inArray(t.placeId, old));
        await tx.delete(s.places).where(inArray(s.places.id, old));
      }
      await seedPlaces(tx, owner.id);
    });
    await client.end();
    console.log('demo places ready');
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
