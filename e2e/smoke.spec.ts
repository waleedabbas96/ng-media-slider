// Smoke test shared by the demo and the Angular version matrix (tools/matrix).
// It needs a page whose first <ng-image-slider> has at least 6 image items.
import { expect, test } from '@playwright/test';
import { leftWithin, watchConsole } from './helpers';

const FIRST = 'ng-image-slider >> nth=0';
const FIRST_CSS = 'ng-image-slider';

test('server-renders the slider, hydrates, slides and opens the lightbox without console errors', async ({ page, request }) => {
  // Server-side rendering: tiles are in the HTML before any script runs.
  const html = await (await request.get('/')).text();
  expect(html).toContain('class="img-div');

  const { problems } = watchConsole(page);
  await page.goto('/');
  const slider = page.locator(FIRST);
  await expect(slider.locator('.img-div').first()).toBeVisible();

  // The version matrix states which change detection the app was built with; make sure it is.
  const expectedMode = process.env['E2E_EXPECT_MODE'];
  if (expectedMode) {
    const zoneLoaded = await page.evaluate(() => typeof (globalThis as { Zone?: unknown }).Zone !== 'undefined');
    expect(zoneLoaded ? 'zone' : 'zoneless').toBe(expectedMode);
  }

  // Wait for the client to take over (hydration), then slide.
  await expect(slider.locator('.main-inner')).toHaveCSS('transform', /matrix|none/);
  const before = await leftWithin(page, FIRST_CSS, 1);
  await slider.locator('.next').click();
  await expect.poll(() => leftWithin(page, FIRST_CSS, 1), { timeout: 5000 }).toBeLessThan(before);

  // Lightbox: native modal, Escape closes it and focus returns to the tile.
  const tile = slider.locator('.img-div[tabindex="0"]').first();
  await tile.click();
  const dialog = page.locator('dialog.ng-image-fullscreen-view');
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((d) => d.matches(':modal'))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(tile).toBeFocused();

  expect(problems).toEqual([]);
});
