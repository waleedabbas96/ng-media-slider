import { ArrowClickEvent } from '../models';
import { DEFAULT_IMAGE_SIZE, NormalizedImageSize } from './normalize-inputs';

/** Measured layout of the slider track. All values in px. */
export interface TrackMetrics {
  containerWidth: number;
  tileWidth: number;
  tileHeight: number;
  space: number;
  /** tileWidth + 2 × space: distance between tile starts. */
  step: number;
  /** step × number of rendered tiles. */
  trackWidth: number;
}

export interface ArrowState {
  prevDisable: boolean;
  nextDisable: boolean;
}

/** Avoids -0, which reads as a different value in equality checks and inline styles. */
const noNegativeZero = (n: number): number => (n === 0 ? 0 : n);

/**
 * Resolves one dimension: a number is px; `'Npx'` and plain numeric strings are px;
 * `'N%'` is a percentage of `reference` (rounded to 2 decimals, as the originals did).
 * Returns `fallback` when the value can't be resolved, including `%` without a reference.
 */
function resolveLength(value: number | string, reference: number | null, fallback: number): number {
  if (typeof value === 'number') {
    return value || fallback;
  }
  const n = parseFloat(value);
  if (!n) {
    return fallback;
  }
  if (value.includes('%') && !value.includes('px')) {
    return reference ? +((reference * n) / 100).toFixed(2) : fallback;
  }
  return n;
}

/**
 * Resolves tile size and track width. `%` width is relative to the container;
 * `%` height is relative to the viewport height (`null` on the server).
 * Height is resolved on the server too, so it matches the browser (DEV-13).
 * Parity reference: `NgImageSliderComponent.setSliderWidth()`.
 */
export function measureTrack(
  size: NormalizedImageSize,
  renderedTiles: number,
  containerWidth: number,
  viewportHeight: number | null,
): TrackMetrics {
  const tileWidth = resolveLength(size.width, containerWidth || null, DEFAULT_IMAGE_SIZE.width as number);
  const tileHeight = resolveLength(size.height, viewportHeight, DEFAULT_IMAGE_SIZE.height as number);
  const step = tileWidth + size.space * 2;
  return {
    containerWidth,
    tileWidth,
    tileHeight,
    space: size.space,
    step,
    trackWidth: renderedTiles * step,
  };
}

/** Finite mode: position after `next`, clamped so the last tile sits flush right. */
export function finiteNext(position: number, metrics: TrackMetrics, slideBy: number): number {
  const distance = metrics.step * slideBy;
  const overflow = metrics.trackWidth + position - metrics.containerWidth;
  if (overflow > distance) return noNegativeZero(position - distance);
  if (overflow > 0) return noNegativeZero(position - overflow);
  return position;
}

/** Finite mode: position after `prev`, clamped at 0. */
export function finitePrev(position: number, metrics: TrackMetrics, slideBy: number): number {
  const target = position + metrics.step * slideBy;
  return target <= 0 ? noNegativeZero(target) : 0;
}

/** Arrow disabled flags at rest. Infinite mode never disables. */
export function arrowState(position: number, metrics: TrackMetrics, infinite: boolean): ArrowState {
  if (infinite) {
    return { prevDisable: false, nextDisable: false };
  }
  return {
    prevDisable: position >= 0,
    nextDisable: metrics.trackWidth + position <= metrics.containerWidth,
  };
}

/**
 * `arrowClick` payload, emitted once the slide animation ends. The disable
 * flags are only included in finite mode.
 */
export function arrowClickPayload(action: 'next' | 'prev', arrows: ArrowState, infinite: boolean): ArrowClickEvent {
  const name = action === 'next' ? 'next' : 'previous';
  return infinite ? { action: name } : { action: name, prevDisable: arrows.prevDisable, nextDisable: arrows.nextDisable };
}

/**
 * Finite mode: position that shows `index` as the first tile (used after a resize),
 * clamped to the track. Uses the ng-image-slider@10 formula, not v16's (DEV-09).
 */
export function finitePositionForIndex(index: number, metrics: TrackMetrics): number {
  const min = -Math.max(0, metrics.trackWidth - metrics.containerWidth);
  return noNegativeZero(Math.min(0, Math.max(min, -metrics.step * index)));
}

/**
 * Index of the first visible tile in finite mode (drives "N of M" pagination).
 * Counts tile margins (DEV-10).
 */
export function visibleIndex(position: number, metrics: TrackMetrics): number {
  return metrics.step > 0 ? Math.round(Math.abs(position) / metrics.step) : 0;
}

const wrap = (n: number, count: number): number => ((n % count) + count) % count;

/**
 * Infinite mode: indices of the items to render, starting `slideBy` items
 * before the first visible one. Length is `count + slideBy`.
 */
export function infiniteOrder(count: number, slideBy: number, first: number): number[] {
  if (count <= 0) {
    return [];
  }
  return Array.from({ length: count + slideBy }, (_, i) => wrap(first - slideBy + i, count));
}

/** Infinite mode: first visible item after one `next` or `prev`. */
export function infiniteStep(count: number, slideBy: number, first: number, direction: 'next' | 'prev'): number {
  if (count <= 0) {
    return 0;
  }
  return wrap(first + (direction === 'next' ? slideBy : -slideBy), count);
}

/** Infinite mode: resting position (track shifted left by the leading copies). */
export function infiniteRestPosition(metrics: TrackMetrics, slideBy: number): number {
  return noNegativeZero(-metrics.step * slideBy);
}

/** Infinite mode: position animated to before snapping back to rest. */
export function infiniteAnimationTarget(metrics: TrackMetrics, slideBy: number, direction: 'next' | 'prev'): number {
  return direction === 'next' ? noNegativeZero(-2 * metrics.step * slideBy) : 0;
}
