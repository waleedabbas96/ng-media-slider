import { SliderItem } from '../models';

export interface AltTitle {
  alt: string;
  title: string;
}

/**
 * Resolves the `alt` and `title` text for an item.
 *
 * With `fallback` on (the `ng-image-slider-v16` behaviour), a missing `alt`
 * uses `title` and a missing `title` uses `alt`. With it off (the
 * `ng-image-slider@10` behaviour), each value is used as given.
 */
export function resolveAltTitle(item: SliderItem | null | undefined, fallback = true): AltTitle {
  const alt = item?.alt?.trim() ?? '';
  const title = item?.title?.trim() ?? '';
  if (!fallback) {
    return { alt, title };
  }
  return { alt: alt || title, title: title || alt };
}
