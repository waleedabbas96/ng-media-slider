import { SliderItem } from '../models';

/** URL shown in a slider tile: `thumbImage`, then `posterImage`, then `video`. */
export function tileSource(item: SliderItem): string {
  return item.thumbImage || item.posterImage || item.video || '';
}

/** URL shown in the lightbox: `image`, then `video`. */
export function lightboxSource(item: SliderItem): string {
  return item.image || item.video || '';
}

/** A tile counts as a video (and shows a play badge) when it has `posterImage` or `video`. */
export function isVideoItem(item: SliderItem): boolean {
  return !!(item.posterImage || item.video);
}
