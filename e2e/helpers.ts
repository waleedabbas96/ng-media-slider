import { ConsoleMessage, Page } from '@playwright/test';

/** Collects console errors/warnings and page errors so a test can assert there were none. */
export function watchConsole(page: Page): { problems: string[] } {
  const problems: string[] = [];
  const ignore = [
    // External demo images and YouTube thumbnails may be blocked or slow in CI; not our errors.
    /Failed to load resource/i,
    /picsum\.photos|img\.youtube\.com|youtube\.com/i,
  ];
  page.on('console', (msg: ConsoleMessage) => {
    if (msg.type() !== 'error' && msg.type() !== 'warning') return;
    const text = msg.text();
    if (!ignore.some((re) => re.test(text) || re.test(msg.location().url ?? ''))) {
      problems.push(`${msg.type()}: ${text}`);
    }
  });
  page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`));
  return { problems };
}

/** Horizontal offset of an element's left edge from its slider's visible area, in px. */
export async function leftWithin(page: Page, sliderSelector: string, index: number): Promise<number> {
  return page.evaluate(
    ([sel, i]) => {
      const slider = document.querySelector(sel as string)!;
      const main = slider.querySelector('.main')!.getBoundingClientRect();
      const tile = slider.querySelectorAll('.img-div')[i as number].getBoundingClientRect();
      return Math.round(tile.left - main.left);
    },
    [sliderSelector, index] as const,
  );
}
