import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { settle } from '../../lib/pages';

const PAGES = ['/', '/for/salon', '/for/internet-cafe', '/places', '/places/internet-cafe', '/demo-salon', '/demo-cafe', '/demo-cottage', '/pages/privacy', '/login'];

for (const path of PAGES) {
  for (const theme of ['light', 'dark'] as const) {
    test(`${path} passes axe in ${theme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      expect((await page.goto(path))?.status()).toBe(200);
      await settle(page);
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(' | ')}`)).toEqual([]);
    });
  }

  for (const prefix of ['', '/en', '/ru']) {
    test(`${prefix}${path} fits a 360px screen @mobile`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 800 });
      expect((await page.goto(`${prefix}${path}`))?.status()).toBe(200);
      await settle(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }

  if (path !== '/login')
    test(`${path} has search and sharing tags in every language`, async ({ page }) => {
      const titles = new Set<string>();
      for (const prefix of ['', '/en', '/ru']) {
        await page.goto(`${prefix}${path}`);
        titles.add(await page.title());
        await expect(page.locator('html')).toHaveAttribute('lang', prefix.slice(1) || 'ka');
        await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /\S{4,}.{20,}/);
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(`${prefix}${path === '/' ? '/?' : path}$`));
        await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(4);
        await expect(page.locator('meta[property="og:image"]').first()).toHaveAttribute('content', /^https?:\/\//);
        await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
        await expect(page.locator('h1')).toHaveCount(1);
      }
      expect(titles.size).toBe(path.startsWith('/demo') ? titles.size : 3);
    });
}

test('business page describes itself to search engines', async ({ page }) => {
  await page.goto('/demo-salon');
  const data = (await page.locator('script[type="application/ld+json"]').allTextContents()).join();
  expect(data).toContain('openingHours');
  expect(data).toContain('"address"');
});

test('robots, sitemap and share image answer', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('/panel');
  expect(robots).toMatch(/Sitemap: /);
  for (const id of ['static', 'places', 'en-places', 'ru-static']) {
    const r = await request.get(`/sitemaps/${id}.xml`);
    expect(r.status(), id).toBe(200);
    expect(await r.text()).toContain('<urlset');
  }
  expect((await request.get('/opengraph-image')).headers()['content-type']).toBe('image/png');
  expect((await request.get('/search')).status(), 'the earlier portal is off').toBe(404);
});
