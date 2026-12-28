import { Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query, Req, Header } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { z } from 'zod';
import {
  adminPlacePlanSchema, adminPlacesQuerySchema, bookingCreateSchema, bookingManualSchema, bookingsRangeSchema, bookingStatusSchema, nightsQuerySchema, placeCheckoutSchema, placeCreateSchema, placeResourceSchema, placeServiceSchema, placesQuerySchema, placeUpdateSchema,
  slotsQuerySchema, slugSchema,
} from '@lokacia/contracts';
import { ClientIp, CurrentUser, NoImpersonation, Public, Roles, SkipAudit } from '../../common/decorators';
import type { AppRequest, AuthUser } from '../../common/request';
import { ApiZodBody, ZBody, ZQuery } from '../../common/zod';
import { AnalyticsService } from '../../integrations/analytics/analytics.service';
import { PlacesService } from './places.service';

/** Public pages: no login, the client books with a name and a phone number. */
@ApiTags('places')
@Controller('v1/places')
@Public()
@SkipAudit()
export class PlacesPublicController {
  constructor(private readonly places: PlacesService) {}

  @Get()
  list(@ZQuery(placesQuerySchema) q: z.infer<typeof placesQuerySchema>) {
    return this.places.list(q);
  }

  @Get('pins')
  @Header('Cache-Control', 'public, max-age=120')
  pins() {
    return this.places.pins();
  }

  @Get('by-slug/:slug')
  get(@Param('slug') slug: string) {
    return this.places.bySlug(slug);
  }

  @Get('by-slug/:slug/slots')
  slots(@Param('slug') slug: string, @ZQuery(slotsQuerySchema) q: z.infer<typeof slotsQuerySchema>) {
    return this.places.slots(slug, q);
  }

  @Get('by-slug/:slug/nights')
  nights(@Param('slug') slug: string, @ZQuery(nightsQuerySchema) q: z.infer<typeof nightsQuerySchema>) {
    return this.places.nights(slug, q);
  }

  @Post('webhooks/dodo')
  @HttpCode(200)
  dodo(@Req() req: AppRequest & { rawBody?: Buffer }) {
    return this.places.dodoWebhook(req.headers, req.rawBody?.toString('utf8') ?? '');
  }

  @Post('by-slug/:slug/bookings')
  @ApiZodBody(bookingCreateSchema)
  book(@Param('slug') slug: string, @ZBody(bookingCreateSchema) body: z.infer<typeof bookingCreateSchema>, @ClientIp() ip: string) {
    return this.places.book(slug, body, ip);
  }

  @Get('bookings/:token')
  booking(@Param('token') token: string, @ClientIp() ip: string) {
    return this.places.publicBooking(token, ip);
  }

  @Post('bookings/:token/cancel')
  @HttpCode(200)
  cancel(@Param('token') token: string, @ClientIp() ip: string) {
    return this.places.publicCancel(token, ip);
  }
}

@ApiTags('places')
@Controller('v1/my/places')
export class PlacesOwnerController {
  constructor(
    private readonly places: PlacesService,
    private readonly analytics: AnalyticsService,
  ) {}

  @Get()
  mine(@CurrentUser() u: AuthUser) {
    return this.places.mine(u);
  }

  @Post()
  @ApiZodBody(placeCreateSchema)
  async create(@CurrentUser() u: AuthUser, @ZBody(placeCreateSchema) body: z.infer<typeof placeCreateSchema>, @Req() req: AppRequest) {
    const place = await this.places.create(u, body);
    // the panel has no Google tag, so the step is reported from here (only for a visitor who agreed to Analytics)
    await this.analytics.track(this.analytics.clientId(req), 'place_created', { category: body.category });
    return place;
  }

  @Get('slug-check')
  async slug(@Query('slug') raw: string, @Query('except') except?: string) {
    const r = slugSchema.safeParse(raw ?? '');
    if (!r.success) return { ok: false, reason: 'invalid' };
    return (await this.places.slugFree(r.data, /^[0-9a-f-]{36}$/i.test(except ?? '') ? except : undefined)) ? { ok: true } : { ok: false, reason: 'taken' };
  }

  @Get(':id')
  get(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    return this.places.get(u, id);
  }

  @Patch(':id')
  @ApiZodBody(placeUpdateSchema)
  update(@CurrentUser() u: AuthUser, @Param('id') id: string, @ZBody(placeUpdateSchema) body: z.infer<typeof placeUpdateSchema>) {
    return this.places.update(u, id, body);
  }

  @Post(':id/resources')
  @ApiZodBody(placeResourceSchema)
  addResource(@CurrentUser() u: AuthUser, @Param('id') id: string, @ZBody(placeResourceSchema) body: z.infer<typeof placeResourceSchema>) {
    return this.places.addResource(u, id, body);
  }

  @Put(':id/resources/:rid')
  @ApiZodBody(placeResourceSchema)
  updateResource(@CurrentUser() u: AuthUser, @Param('id') id: string, @Param('rid') rid: string, @ZBody(placeResourceSchema) body: z.infer<typeof placeResourceSchema>) {
    return this.places.updateResource(u, id, rid, body);
  }

  @Delete(':id/resources/:rid')
  removeResource(@CurrentUser() u: AuthUser, @Param('id') id: string, @Param('rid') rid: string) {
    return this.places.removeResource(u, id, rid);
  }

  @Post(':id/services')
  @ApiZodBody(placeServiceSchema)
  addService(@CurrentUser() u: AuthUser, @Param('id') id: string, @ZBody(placeServiceSchema) body: z.infer<typeof placeServiceSchema>) {
    return this.places.addService(u, id, body);
  }

  @Put(':id/services/:sid')
  @ApiZodBody(placeServiceSchema)
  updateService(@CurrentUser() u: AuthUser, @Param('id') id: string, @Param('sid') sid: string, @ZBody(placeServiceSchema) body: z.infer<typeof placeServiceSchema>) {
    return this.places.updateService(u, id, sid, body);
  }

  @Delete(':id/services/:sid')
  removeService(@CurrentUser() u: AuthUser, @Param('id') id: string, @Param('sid') sid: string) {
    return this.places.removeService(u, id, sid);
  }

  @Get(':id/bookings')
  bookings(@CurrentUser() u: AuthUser, @Param('id') id: string, @ZQuery(bookingsRangeSchema) q: z.infer<typeof bookingsRangeSchema>) {
    return this.places.bookings(u, id, q);
  }

  @Post(':id/bookings')
  @ApiZodBody(bookingManualSchema)
  addBooking(@CurrentUser() u: AuthUser, @Param('id') id: string, @ZBody(bookingManualSchema) body: z.infer<typeof bookingManualSchema>) {
    return this.places.addBooking(u, id, body);
  }

  @Post(':id/bookings/:bid/status')
  @HttpCode(200)
  @ApiZodBody(bookingStatusSchema)
  setStatus(@CurrentUser() u: AuthUser, @Param('id') id: string, @Param('bid') bid: string, @ZBody(bookingStatusSchema) body: z.infer<typeof bookingStatusSchema>) {
    return this.places.setBookingStatus(u, id, bid, body.status);
  }

  @Post(':id/checkout')
  @HttpCode(200)
  @NoImpersonation()
  @ApiZodBody(placeCheckoutSchema)
  checkout(@CurrentUser() u: AuthUser, @Param('id') id: string, @ZBody(placeCheckoutSchema) body: z.infer<typeof placeCheckoutSchema>, @Req() req: AppRequest) {
    return this.places.checkout(u, id, body, this.analytics.clientId(req));
  }

  @Get(':id/customers')
  customers(@CurrentUser() u: AuthUser, @Param('id') id: string, @Query('q') q?: string) {
    return this.places.customers(u, id, typeof q === 'string' ? q.slice(0, 60) : undefined);
  }
}

@ApiTags('admin')
@Roles('admin')
@Controller('v1/admin/places')
export class PlacesAdminController {
  constructor(private readonly places: PlacesService) {}

  @Get()
  list(@ZQuery(adminPlacesQuerySchema) q: z.infer<typeof adminPlacesQuerySchema>) {
    return this.places.adminList(q);
  }

  @Post(':id/plan')
  @HttpCode(200)
  @ApiZodBody(adminPlacePlanSchema)
  plan(@Param('id') id: string, @ZBody(adminPlacePlanSchema) body: z.infer<typeof adminPlacePlanSchema>) {
    return this.places.setPlan(id, body);
  }
}
