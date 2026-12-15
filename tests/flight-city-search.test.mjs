import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { startPreview } from './preview.mjs';

test('homepage sends selected domestic and international flight cities to Wayline trips', async () => {
  const preview = await startPreview();
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(8_000);
    const requestedDestinations = [];
    await page.route('**/api/v1/**', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.pathname.endsWith('/trips')) {
        assert.equal(request.method(), 'GET');
        assert.equal(url.searchParams.get('mode'), 'flight');
        assert.equal(url.searchParams.get('origin'), 'delhi');
        assert.equal(url.searchParams.get('departure_date'), '2099-12-22');
        assert.equal(url.searchParams.get('seats'), '2');
        requestedDestinations.push(url.searchParams.get('destination'));
        return route.fulfill({ json: { demo: true, currency: 'INR', trips: [] } });
      }
      return route.fulfill({ json: { routes: [] } });
    });

    await page.goto(preview.url);
    const form = page.locator('#booking');
    await form.getByLabel('From', { exact: true }).fill('Delhi (DEL)');
    await form.getByLabel('Departure', { exact: true }).fill('2099-12-22');
    await form.getByLabel('Travellers', { exact: true }).selectOption('2');

    for (const [selectedCity, expectedCity] of [
      ['Mumbai (BOM)', 'mumbai'],
      ['Dubai (DXB)', 'dubai'],
    ]) {
      await form.getByLabel('To', { exact: true }).fill(selectedCity);
      await form.getByRole('button', { name: 'Search Flights', exact: true }).click();
      await page.getByRole('dialog', { name: 'Search results' }).getByText('No trips with enough seats for this route and date.').waitFor();
      assert.equal(requestedDestinations.at(-1), expectedCity);
      if (expectedCity === 'mumbai') {
        await page.getByRole('button', { name: 'Edit search' }).click();
      }
    }
    assert.deepEqual(requestedDestinations, ['mumbai', 'dubai']);
  } finally {
    await browser.close();
    preview.server.close();
  }
});
