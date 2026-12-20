import { Module } from '@nestjs/common';
import { PlacesAdminController, PlacesOwnerController, PlacesPublicController } from './places.controller';
import { DodoClient } from './dodo.client';
import { PlacesService } from './places.service';
import { PlacesSmsService } from './places-sms.service';

/** Booking platform: business pages, free slots, bookings and their SMS. */
@Module({ controllers: [PlacesPublicController, PlacesOwnerController, PlacesAdminController], providers: [PlacesService, PlacesSmsService, DodoClient], exports: [PlacesService, PlacesSmsService] })
export class PlacesModule {}
