import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import { startPreview } from './preview.mjs';

let browser;
let preview;
before(async () => {
  preview = await startPreview();
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
  preview?.server.close();
});

for (const width of [1440, 820, 390]) {
  test(`Homepage at ${width}px`, async () => {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      reducedMotion: 'reduce',
    });
    try {
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.route('https://api.open-meteo.com/**', (route) =>
        route.abort(),
      );
      await page.route('**/api/v1/trips?*', (route) => {
        const query = new URL(route.request().url()).searchParams;
        assert.ok(['flight', 'train', 'bus'].includes(query.get('mode')));
        assert.equal(query.get('origin'), 'mumbai');
        assert.equal(query.get('destination'), 'delhi');
        return route.fulfill({ json: { trips: [] } });
      });
      await page.goto(preview.url);
      await page.getByRole('heading', { level: 1 }).waitFor();
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width,
      );
      const navigation = page.getByRole('navigation', {
        name: 'Main navigation',
      });
      assert.equal(await navigation.getByRole('button', { name: 'Home', exact: true }).count(), 0);
      for (const [category, action] of [
        ['Flights', 'Search Flights'],
        ['Hotels', 'Search Hotels'],
        ['Holidays', 'Explore Packages'],
        ['Trains', 'Search Trains'],
        ['Buses', 'Search Buses'],
        ['Cabs', 'Search Cabs'],
        ['Visa', 'Explore Visa Options'],
      ]) {
        const menu = page.getByRole('button', { name: 'Toggle navigation' });
        if (await menu.isVisible()) await menu.click();
        await navigation
          .getByRole('button', { name: category, exact: true })
          .click();
        await page
          .locator('#booking')
          .getByRole('button', { name: action, exact: true })
          .click();
        await page
          .getByRole('dialog', { name: 'Search results' })
          .getByRole('heading', { name: `${category} search` })
          .waitFor();
        await page.getByRole('button', { name: 'Close', exact: true }).click();
      }
      const credits = await page.getByRole('link', { name: 'Media credits' }).getAttribute('href');
      assert.equal((await page.request.get(new URL(credits, preview.url).href)).ok(), true);
      assert.deepEqual(errors, []);
    } finally {
      await page.close();
    }
  });
}
