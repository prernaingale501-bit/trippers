import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright';
import { startPreview } from './preview.mjs';

test('weather, scenes, budget, seasonal discovery, rooms and itinerary are connected', async () => {
  const preview = await startPreview();
  const browser = await chromium.launch({
    args: ['--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 820, height: 900 },
      reducedMotion: 'reduce',
    });
    const stamp = Math.trunc(Date.now() / 1000);
    await page.route('https://api.open-meteo.com/**', (route) =>
      route.fulfill({
        json: {
          current: { temperature_2m: 27, weather_code: 3, time: stamp },
          daily: {
            sunrise: [stamp - 20_000],
            sunset: [stamp + 20_000],
            time: [stamp],
            weather_code: [3],
            temperature_2m_max: [29],
            temperature_2m_min: [22],
          },
        },
        headers: { 'Access-Control-Allow-Origin': '*' },
      }),
    );
    await page.clock.setFixedTime(new Date('2027-02-12T10:00:00'));
    await page.goto(preview.url);
    await page.waitForFunction(() => document.querySelector('input[aria-label="Departure"]')?.value === '2027-02-19');
    await page.locator('header').getByRole('button', { name: 'Currency and language' }).click();
    await page.getByLabel('Appearance').selectOption('dark');
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByText('27°C · Overcast', { exact: true }).waitFor();
    await page.getByText('Sunrise, sunset and forecast').click();
    await page.getByText(/22–29°C/).waitFor();
    await page.getByLabel('Scene lighting').selectOption('night');
    await page.locator('img.hero-photo[src$="mumbai-night.webp"]').waitFor();
    const clip = await page.request.get(
      new URL('media/mumbai-night.mp4', preview.url).href,
    );
    assert.equal(clip.ok(), true);
    await page.getByLabel('Scene lighting').selectOption('day');
    await page.locator('#budget input[type=range]').focus();
    await page.keyboard.press('Home');
    await page.getByText('0 destinations within budget').waitFor();
    await page.getByRole('button', { name: 'Show on globe' }).click();
    await page.locator('.budget-globe .earth-shell').waitFor();
    await page.getByRole('button', { name: 'Close budget globe' }).click();
    await page.locator('#seasons select').selectOption('0');
    await page
      .getByRole('heading', { name: 'Winter in the Swiss Alps' })
      .waitFor();
    await page.locator('#stays .story-card button').first().click();
    await page.getByRole('button', { name: 'Try the 360° tour demo' }).click();
    await page.locator('.panorama-stage canvas:visible, .panorama-demo img:visible').first().waitFor();
    await page.getByRole('button', { name: 'Close 360° demo' }).click();
    await page.getByText('Compare sample room types').click();
    await page.getByRole('button', { name: 'Select Deluxe room' }).click();
    assert.equal(
      await page.getByLabel('Room type').inputValue(),
      'Deluxe room',
    );
    await page
      .getByLabel('Describe your trip')
      .fill('5 days in Bali under ₹80,000');
    await page.getByRole('button', { name: 'Generate itinerary' }).click();
    await page.getByLabel('Day 2').fill('Visit Ubud.');
    await page.getByRole('button', { name: 'Add day' }).click();
    await page.getByLabel('Day 6').waitFor();
    await page.getByRole('button', { name: 'Save itinerary' }).click();
    await page.getByRole('button', { name: 'My Trips' }).click();
    await page
      .getByRole('dialog')
      .getByText(/Visit Ubud/)
      .waitFor();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('button', { name: 'Use in holiday search' }).click();
    assert.equal(
      await page.getByLabel('Destination country').inputValue(),
      'Indonesia',
    );
  } finally {
    await browser.close();
    preview.server.close();
  }
});
