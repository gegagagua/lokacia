# Changelog

## 2026-12-27 — Places on the home page, faster phones, card payments on
- Home page lists the places themselves: address, phone, route and booking buttons, in place of the example calendars.
- Phones: the first screen is the title, "near me" and the list; the map opens on request; no scroll-driven 3D.
- Speed: stylesheet 143 → 46 KB and inlined, Cyrillic font no longer loaded on Georgian pages, smaller city pictures with long caching. Lighthouse mobile on a local production build: 93–100 performance, 100 accessibility, best practices and SEO.
- SEO: `llms.txt`, shorter `robots.txt` (only the booking site's private paths).
- Dodo Payments switched on in production (two plan products and a webhook on the shared account).
- Advertising videos: `video/` (Remotion), see its README.
- Google tag and Google Analytics on public pages; off on booking links, login and the owner panel. Privacy page updated in three languages.
- 2026-12-28: cookie question. Google Analytics starts only with the visitor's consent; the choice can be changed from the footer.
- 2026-12-28: directory entries. 20 salons and 16 game rooms of Tbilisi are in the home list, on the map and on `/places`, each with address, number, route and call; they have no page and no online booking (`listed_places`, API `slug: null`).
- 2026-12-28: 25 more directory entries from other districts (61 in all); the home map opens on Gaming Room Mirage at zoom 18, zooms 8–20 with buttons and shows every pin; cottages removed from the site; "ადგილები" is in the header menu.
- 2026-12-28: a click on a directory entry opens the place's own card on Google Maps in a new tab (exact link kept for all 61); the list cards on the home page and `/places` are redesigned.
- 2026-12-29: booking SMS free for every registered place (50 a month on the free plan) and said so in the description, pricing, FAQ and terms; Analytics events in the browser and from the API (sign-up, page created, purchase); search titles and a structured list on `/places`; public pages enter the back/forward cache.
- 2027-01-01: Facebook page created and linked from the footer and the structured data; launch video ("a new platform for your business") made in three formats, posted on Facebook and shown on the home page.

## 2026-12-20 — New design
- Home page opens with a 3D map of Tbilisi and the list of places next to it; the camera follows the list.
- New mark, colours and lighter type on every page; scroll-driven 3D phone, cards and parallax.
- Fixed: lists and map pins never showed the lowest price of a place.

## 2026-12-20 — Booking platform
- Business page at `lokacia.ge/<name>`: services and prices, hours, map, entrance, parking, online booking; printable QR sign.
- Three ways to book: person and hour (salon), several seats by the hour (internet cafe), nights (private house).
- Owner panel for the phone: calendar, manual entries, customers, services, page, plan. Admin list with plan granting.
- SMS through Sendivos: confirmation, reminder, cancel link, notice to the owner. Plans paid through Dodo Payments.
- "Near me": nearest places with distance and map.
- New brand (address plate), home page, pages per business type, Georgian, English and Russian.
- Earlier commercial-space portal switched off behind `LEGACY_PORTAL`.

## 2026-09-17 — v1.0 build + v2.0 web features
- Phase 0: pnpm/Turborepo monorepo, TS strict, shared config, docker-compose, CI, check:ka, Drizzle schema for v1+v2 with Postgres RLS, rich Georgian demo seed.
- Phase 1: design tokens (light/dark, WCAG-tested), full component library with Storybook 10 + axe (0 violations), SpacePlan, MapView with pin-drop, favicons.
- Phases 2–3: OTP + rotating refresh auth, orgs/invites/roles, audit log, listings lifecycle, 7-step publishing wizard, media pipeline, SSR listing page with passport, history, cost calculator, verification, off-plan, short-term.
- Phases 4–9: admin moderation/users/settings/CMS/taxonomy, search (business-type filters, map split view, NL parser), location insights, district price map, liveness automation, alerts, favorites/compare, demand board, viewings + ICS, WebSocket chat, offers + contract PDF, AI descriptions & advice, stats, services marketplace.
- Phases 10–12: broker CRM app (all C1–C24) — contacts dedup, matching, kanban, calendar routes, inbox, client portal, feeds (XSD), presentations, sequences, team, KPI, documents/e-sign, co-brokering, PWA offline, import/export.
- Phase 13: billing with mock PSP, signed idempotent webhooks, invoices, grace/downgrade, launch promo, VIP, reports.
- Phases 14–15: landing pages, sitemap index, OG images, security headers, ops docs, backups/restore drill, feedback & analytics, e2e suite (64 tests incl. axe + SEO + mobile).
- Phases 16–20, 23–24: foot traffic + location score, escrow + ledger, rent payments, 3D tours, analytics API, property management, finance marketplace.
- Tests: 164 unit/integration (contracts 13, ai eval 1, ui 26, api 124) + 64 Playwright e2e — all green.

## 2026-09-17 — i18n, security, mobile, design v2
- en/ru translations for web/CRM/admin (8 410 strings, `pnpm check:i18n`), `/en` `/ru` routes, hreflang, per-locale sitemaps and listing text.
- Security review: 41 findings fixed (payments/escrow idempotency, IDOR, XSS via uploads, rate limits, CSRF JSON-only, DB deadlock); 0 high/critical advisories.
- Expo mobile app (`apps/mobile`): OTP auth with secure tokens, search/map/listing/favorites/chat/offers/viewings, broker on-site capture, push registration, EAS profiles.
- Real OpenStreetMap POIs for Tbilisi, Batumi, Kutaisi, Rustavi (14 283); foot-traffic map metric; location score on cards.
- Design system v2 (owner feedback): FiraGO, modern tokens with soft shadows and larger radii, illustrated listing imagery, redesigned public portal, account area, CRM, admin, billing/v2 and Storybook.
- Fixes: MapLibre v6 worker served from `public/maplibre` (GeoJSON layers now render), cookie-based theme (no inline script), hydration and mobile-overflow issues.
- Verification: 244 unit/integration tests (API 163, UI 28, mobile 27, contracts 17, web 8, AI eval 1), 69 Playwright e2e incl. axe, 102-page QA sweep clean.
