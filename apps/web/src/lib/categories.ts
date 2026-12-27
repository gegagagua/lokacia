import { PLACE_CATEGORIES, RETIRED_PLACE_CATEGORIES, type PlaceCategory } from '@lokacia/contracts/core';

/** Addresses use hyphens (`/places/internet-cafe`), the data uses underscores. */
export const categoryPath = (c: PlaceCategory) => c.replace('_', '-');
/** Cottages by the day are no longer offered (2026-12-28): the category stays in the data for pages made earlier, but has no list, filter or owner page. */
export const RETIRED = RETIRED_PLACE_CATEGORIES;
export const categoryFromPath = (s: string) => PLACE_CATEGORIES.find((c) => categoryPath(c) === s && !RETIRED.includes(c));
/** Categories with their own page for business owners. */
export const OWNER_PAGES = ['salon', 'barber', 'internet_cafe'] as const satisfies readonly PlaceCategory[];
/** schema.org type per category. */
export const SCHEMA_TYPE: Record<PlaceCategory, string> = {
  salon: 'BeautySalon', barber: 'HairSalon', internet_cafe: 'LocalBusiness', cottage: 'LodgingBusiness', sport: 'SportsActivityLocation', rental: 'LocalBusiness', studio: 'LocalBusiness', medical: 'MedicalBusiness', auto: 'AutoRepair', education: 'LocalBusiness', other: 'LocalBusiness',
};
