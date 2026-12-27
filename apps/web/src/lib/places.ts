import 'server-only';
import { cache } from 'react';
import type { PlaceCardDto, PlaceCategory, PlacePinDto, PlacePublicDto } from '@lokacia/contracts/core';
import { api, apiOrNull } from './api-server';

export const getPlace = cache((slug: string) => apiOrNull<PlacePublicDto>(`/places/by-slug/${encodeURIComponent(slug)}`, { auth: false, revalidate: 60 }));
/** Never breaks a page or the sitemap when the API is restarting. */
export const listPlaces = cache((category?: PlaceCategory, limit = 60) => api<PlaceCardDto[]>(`/places?limit=${limit}${category ? `&category=${category}` : ''}`, { auth: false, revalidate: 300 }).catch(() => [] as PlaceCardDto[]));
/** Places for the first screen; "near me" asks for all of them in the browser. */
export const listPins = cache(() => api<PlacePinDto[]>('/places/pins', { auth: false, revalidate: 300 }).then((x) => x.slice(0, 200), () => [] as PlacePinDto[]));
