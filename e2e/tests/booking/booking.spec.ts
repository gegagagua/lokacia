import { expect, test, type Page } from '@playwright/test';
import { OTP_CODE } from '../../lib/env';
import { trackConsoleErrors } from '../../lib/pages';

/** Needs the demo places: pnpm --filter @lokacia/db seed:places */
const phone = () => `5559${String(Math.floor(Math.random() * 1e5)).padStart(5, '0')}`;

async function finish(page: Page) {
  await page.locator('#bk-name').fill('ტესტი ბრაუზერი');
  await page.locator('#bk-phone').fill(phone());
  await page.locator('form button[type=submit]').click();
  await page.locator('a[href*="/b/"]').click();
  await page.waitForURL(/\/b\//);
}
/** Also frees the time, so the tests can run again. */
async function cancel(page: Page) {
  await page.getByRole('button', { name: 'ჩაწერის გაუქმება' }).click();
  await page.getByRole('group').getByRole('button').last().click();
  await expect(page.getByText('დრო გათავისუფლდა')).toBeVisible();
}
async function login(page: Page, number: string) {
  await page.locator('input[type=tel]').fill(number);
  await page.locator('form button[type=submit]').click();
  await page.locator('input[autocomplete=one-time-code]').fill(OTP_CODE);
  await page.locator('form button[type=submit]').click();
}

test('salon: book a time and cancel it by link @mobile', async ({ page }) => {
  const errors = trackConsoleErrors(page);
  await page.goto('/demo-salon');
  await page.locator('button[aria-pressed]').last().click();
  await finish(page);
  await cancel(page);
  expect(errors).toEqual([]);
});

test('booking form explains a wrong phone number', async ({ page }) => {
  await page.goto('/demo-salon');
  await page.locator('button[aria-pressed]').last().click();
  await page.locator('#bk-name').fill('ნინო');
  await page.locator('#bk-phone').fill('12');
  await page.locator('form button[type=submit]').click();
  await expect(page.locator('#bk-phone')).toBeFocused();
  await expect(page.locator('#bk-phone')).toHaveAttribute('aria-invalid', 'true');
});

test('internet cafe: three seats cost three times as much @mobile', async ({ page }) => {
  await page.goto('/demo-cafe');
  const more = page.getByRole('group', { name: 'რამდენი ადგილი' }).getByRole('button').last();
  await more.click();
  await more.click();
  await page.locator('button[aria-pressed]').last().click();
  await expect(page.locator('form')).toContainText('12 ₾');
  await finish(page);
  await cancel(page);
});

test('cottage: pick arrival and departure @mobile', async ({ page }) => {
  await page.goto('/demo-cottage');
  const calendar = page.locator('fieldset').last();
  await calendar.getByRole('button').nth(1).click(); // next month
  const days = calendar.locator('button:not([disabled])').filter({ hasText: /^\d+$/ });
  await days.filter({ hasText: /^12$/ }).click();
  await days.filter({ hasText: /^14$/ }).click();
  await expect(page.locator('form')).toContainText('900 ₾');
  await finish(page);
  await cancel(page);
});

test('owner: home page form leads to a working page of their own @mobile', async ({ page }) => {
  const number = phone();
  const name = `Test Place ${number.slice(4)}`;
  await page.goto('/');
  await page.locator('main form input').first().fill(name);
  await page.locator('main form button').first().click();
  await page.waitForURL(/\/login/);
  await login(page, number);
  await page.waitForURL(/\/panel\/new/);
  await page.locator('input[type=tel]').fill(number);
  await page.locator('input[autocomplete=street-address]').fill('თბილისი, რუსთაველის 1');
  await page.getByLabel('ხელოსნები').fill('გიო, ლუკა');
  await page.locator('form button[type=submit]').click();
  await page.waitForURL(/\/panel\/page/);
  await page.goto(`/test-place-${number.slice(4)}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  await expect(page.locator('button[aria-pressed]').first()).toBeVisible();
  // places cannot be deleted by their owner: take it off the site
  const mine = (await (await page.request.get('/api/v1/my/places')).json()) as { id: string }[];
  for (const p of mine) expect((await page.request.patch(`/api/v1/my/places/${p.id}`, { data: { active: false } })).ok()).toBeTruthy();
});

test('the panel needs a login and the admin list needs the admin role', async ({ page }) => {
  await page.goto('/panel/admin');
  await expect(page).toHaveURL(/\/login\?next=/);
  await login(page, '500000003');
  await page.waitForURL(/\/panel\/admin/);
  await expect(page.locator('main tbody tr')).toHaveCount(0);
  expect((await page.request.get('/api/v1/admin/places')).status()).toBe(403);
});

test.describe('near me', () => {
  test.use({ geolocation: { latitude: 41.7252, longitude: 44.7702 }, permissions: ['geolocation'] });
  test('sorts our places by distance and keeps the position in the browser @mobile', async ({ page }) => {
    const sent: string[] = [];
    page.on('request', (r) => sent.push(`${r.url()} ${r.postData() ?? ''}`));
    await page.goto('/');
    await page.getByRole('button', { name: 'ჩემთან ახლოს' }).click();
    const items = page.getByRole('list', { name: 'უახლოესი ადგილები' }).getByRole('listitem');
    await expect(items.first()).toContainText(/\d (მ|კმ)/);
    const metres = (await items.allTextContents()).map((x) => /([\d,]+) (მ|კმ)/.exec(x)!).map((m) => Number(m[1]!.replace(',', '.')) * (m[2] === 'კმ' ? 1000 : 1));
    expect(metres).toEqual([...metres].sort((a, b) => a - b));
    expect(sent.filter((x) => x.includes('41.725') || x.includes('44.770'))).toEqual([]);
  });
});

test('near me: explains what to do when the position is refused', async ({ page }) => {
  await page.goto('/places');
  await page.getByRole('button', { name: 'ჩემთან ახლოს' }).click();
  await expect(page.getByRole('alert').filter({ hasText: /\S/ })).toBeVisible();
});
