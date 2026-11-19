// Behaviour that needs a real browser (layout, focus, accessibility), against the demo app.
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { leftWithin, watchConsole } from './helpers';

test.skip(!!process.env['E2E_NO_SERVER'], 'Demo-only checks; the version matrix runs smoke.spec.ts only.');

const FINITE = 'section:nth-of-type(1) ng-image-slider';
const INFINITE = 'section:nth-of-type(2) ng-image-slider';
const RTL = '[data-testid="rtl"] ng-image-slider';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.locator(FINITE).locator('.img-div').first()).toBeVisible();
});

test('has no accessibility violations (slider and open lightbox)', async ({ page }) => {
  const sliderResults = await new AxeBuilder({ page }).include('ng-image-slider').analyze();
  expect(sliderResults.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);

  await page.locator(FINITE).locator('.img-div').first().click();
  await expect(page.locator('dialog.ng-image-fullscreen-view')).toBeVisible();
  const lightboxResults = await new AxeBuilder({ page }).include('dialog.ng-image-fullscreen-view').analyze();
  expect(lightboxResults.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});

test('slides the right way on a right-to-left page', async ({ page }) => {
  const rtl = page.locator(RTL);
  await rtl.scrollIntoViewIfNeeded();
  // First tile starts at the left edge, like on an LTR page.
  expect(await leftWithin(page, RTL, 0)).toBeLessThanOrEqual(5);
  const secondBefore = await leftWithin(page, RTL, 1);
  await rtl.locator('.next').click();
  await expect.poll(() => leftWithin(page, RTL, 1), { timeout: 5000 }).toBeLessThanOrEqual(5);
  expect(secondBefore).toBeGreaterThan(100);
  await expect(rtl.locator('.ng-main-pagination')).toHaveText('2 of 8');
  // Captions follow the direction input.
  await expect(rtl.locator('.caption').first()).toHaveAttribute('dir', 'rtl');
});

test('arrow keys only move the slider that has focus', async ({ page }) => {
  const finite = page.locator(FINITE);
  const firstTile = finite.locator('.img-div').first();
  await firstTile.focus();
  await page.keyboard.press('ArrowRight');
  await expect(finite.locator('.ng-main-pagination')).toHaveText('2 of 8', { timeout: 5000 });
  await expect(page.locator(RTL).locator('.ng-main-pagination')).toHaveText('1 of 8');
});

test('keyboard focus pauses autoplay, and moving focus away resumes it', async ({ page }) => {
  const infinite = page.locator(INFINITE);
  const live = infinite.locator('.nms-visually-hidden');
  await expect(live).toHaveAttribute('aria-live', 'off'); // autoplay running
  await infinite.locator('.img-div[tabindex="0"]').first().focus();
  await page.keyboard.press('Shift+Tab'); // keyboard focus inside: :focus-visible applies
  await page.keyboard.press('Tab');
  await expect(live).toHaveAttribute('aria-live', 'polite');
  await page.locator('h1').click();
  await expect(live).toHaveAttribute('aria-live', 'off');
});

test('several sliders work independently without console errors', async ({ page }) => {
  const { problems } = watchConsole(page);
  await page.reload();
  const finite = page.locator(FINITE);
  await finite.locator('.next').click();
  await page.locator(RTL).locator('.next').click();
  await expect(finite.locator('.ng-main-pagination')).toHaveText('2 of 8', { timeout: 5000 });
  await expect(page.locator(RTL).locator('.ng-main-pagination')).toHaveText('2 of 8', { timeout: 5000 });
  // Lightbox from the infinite slider while the others keep their state.
  await page.locator(INFINITE).locator('.img-div[tabindex="0"]').first().click();
  await expect(page.locator('dialog.ng-image-fullscreen-view')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog.ng-image-fullscreen-view')).toHaveCount(0);
  await expect(finite.locator('.ng-main-pagination')).toHaveText('2 of 8');
  expect(problems).toEqual([]);
});

test('applies theme variables set on the element or on an ancestor', async ({ page }) => {
  await page.addStyleTag({
    content: `
      section:nth-of-type(1) ng-image-slider { --nms-arrow-background: rgb(1, 2, 3); }
      body { --nms-tile-radius: 11px; --nms-lightbox-background: rgb(4, 5, 6); }
    `,
  });
  const finite = page.locator(FINITE);
  await expect(finite.locator('.next')).toHaveCSS('background-color', 'rgb(1, 2, 3)');
  await expect(finite.locator('.img-div').first()).toHaveCSS('border-top-left-radius', '11px');
  // Untouched variables keep their defaults.
  await expect(page.locator(RTL).locator('.next')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await finite.locator('.img-div').first().click();
  await expect(page.locator('dialog .lightbox-wrapper')).toHaveCSS('background-color', 'rgb(4, 5, 6)');
});

test('lets apps set a slider background, tile background and image fit', async ({ page }) => {
  const finite = page.locator(FINITE);
  // Defaults keep the original look.
  await expect(finite.locator('.main')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(finite.locator('.img-div').first()).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  await expect(finite.locator('.img-div img').first()).toHaveCSS('object-fit', 'cover');

  await page.addStyleTag({
    content: `ng-image-slider { --nms-slider-background: #000; --nms-tile-background: #000; --nms-image-fit: contain; }`,
  });
  await expect(finite.locator('.main')).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  await expect(finite.locator('.img-div').first()).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  await expect(finite.locator('.img-div img').first()).toHaveCSS('object-fit', 'contain');
});

test('shows the loading spinner in the lightbox until the image arrives', async ({ page }) => {
  // Hold the first full-size image so the spinner stays up long enough to inspect.
  await page.route('**/picsum.photos/id/1015/1200/800', () => new Promise(() => undefined));
  await page.reload();
  await page.locator(FINITE).locator('.img-div').first().click();
  const spinner = page.locator('dialog .pre-loader .mnml-spinner');
  await expect(spinner).toBeVisible();
  const background = await spinner.evaluate((el) => getComputedStyle(el).backgroundImage);
  expect(background.startsWith('url("data:image/gif;base64,')).toBe(true);
});

test('does not animate with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  const finite = page.locator(FINITE);
  await finite.locator('.next').click();
  await expect(finite.locator('.main-inner')).toHaveCSS('transition-duration', '0s');
  await expect(finite.locator('.ng-main-pagination')).toHaveText('2 of 8');
});
