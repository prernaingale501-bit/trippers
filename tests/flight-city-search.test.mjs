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
    const requestedAirportRoutes = [];
    let expectedAirportDestination = '';
    await page.route('**/api/v1/**', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.pathname.endsWith('/flights/offers')) {
        const body = request.postDataJSON();
        assert.equal(request.method(), 'POST');
        assert.deepEqual(body, {
          origin: 'DEL', destination: expectedAirportDestination,
          adults: 2, departure_date: '2099-12-22',
        });
        requestedAirportRoutes.push(body);
        return route.fulfill({ json: {
          provider: 'flightapi', bookable: false, adults: body.adults,
          searched_at: '2099-12-01T08:00:00Z',
          offers: [{ origin: 'DEL', destination: body.destination, departure: '2099-12-22T06:20:00', arrival: '2099-12-22T08:40:00', stops: 0, airlines: ['Demo Airline'], amount: 6871.21, currency: 'INR' }],
        } });
      }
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

    for (const [selectedCity, expectedCity, expectedCode] of [
      ['Mumbai (BOM)', 'mumbai', 'BOM'],
      ['Dubai (DXB)', 'dubai', 'DXB'],
    ]) {
      expectedAirportDestination = expectedCode;
      await form.getByLabel('To', { exact: true }).fill(selectedCity);
      await form.getByRole('button', { name: 'Search Flights', exact: true }).click();
      await page.getByRole('dialog', { name: 'Search results' }).getByText('No trips with enough seats for this route and date.').waitFor();
      await page.getByRole('dialog', { name: 'Search results' }).getByText('Demo Airline').waitFor();
      assert.equal(requestedDestinations.at(-1), expectedCity);
      if (expectedCity === 'mumbai') {
        await page.getByRole('button', { name: 'Edit search' }).click();
      }
    }
    assert.deepEqual(requestedDestinations, ['mumbai', 'dubai']);
    assert.deepEqual(requestedAirportRoutes.map((route) => route.destination), ['BOM', 'DXB']);
  } finally {
    await browser.close();
    preview.server.close();
  }
});
