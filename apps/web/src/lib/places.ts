import 'server-only';
import { cache } from 'react';
import type { PlaceCardDto, PlaceCategory, PlacePublicDto } from '@lokacia/contracts/core';
import { api, apiOrNull } from './api-server';

export const getPlace = cache((slug: string) => apiOrNull<PlacePublicDto>(`/places/by-slug/${encodeURIComponent(slug)}`, { auth: false, revalidate: 60 }));
/** Never breaks a page or the sitemap when the API is restarting. */
export const listPlaces = cache((category?: PlaceCategory, limit = 60) => api<PlaceCardDto[]>(`/places?limit=${limit}${category ? `&category=${category}` : ''}`, { auth: false, revalidate: 300 }).catch(() => [] as PlaceCardDto[]));
