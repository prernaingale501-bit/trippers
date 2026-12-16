import { chromium } from 'playwright';
import { startPreview } from './preview.mjs';

const preview = await startPreview();
const browser = await chromium.launch();
try {
  for (const width of [1440, 820, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      reducedMotion: 'reduce',
    });
    const client = await page.context().newCDPSession(page);
    await client.send('Network.enable');
    await client.send('Network.setCacheDisabled', { cacheDisabled: true });
    await page.route('https://api.open-meteo.com/**', (route) => route.abort());
    await page.addInitScript(() => {
      window.metrics = { lcpMs: 0, cls: 0, interactionMs: 0 };
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          window.metrics.lcpMs = entry.startTime;
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          if (!entry.hadRecentInput) window.metrics.cls += entry.value;
      }).observe({ type: 'layout-shift', buffered: true });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          if (entry.interactionId)
            window.metrics.interactionMs = Math.max(
              window.metrics.interactionMs,
              entry.duration,
            );
      }).observe({ type: 'event', buffered: true, durationThreshold: 16 });
    });
    await page.goto(preview.url, { waitUntil: 'load' });
    await page.locator('img.hero-photo').evaluate((node) => node.decode());
    await page.waitForTimeout(700);
    await page.getByRole('button', { name: /Explore from Mumbai/ }).click();
    await page.getByLabel('Search cities').fill('Paris');
    await page.waitForTimeout(250);
    console.log(
      JSON.stringify({ width, ...(await page.evaluate(() => window.metrics)) }),
    );
    await page.close();
  }
} finally {
  await browser.close();
  preview.server.close();
}
