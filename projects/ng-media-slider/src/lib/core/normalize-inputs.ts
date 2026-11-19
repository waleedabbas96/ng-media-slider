import { OrderType, TextDirection } from '../models';

export interface NormalizedImageSize {
  /** px number, or the original `'Npx'` / `'N%'` / numeric string. */
  width: number | string;
  height: number | string;
  space: number;
}

export interface NormalizedAutoSlide {
  /** 0 = off. */
  intervalMs: number;
  stopOnHover: boolean;
}

export interface NormalizedFallbackImage {
  image: string | null;
  thumbImage: string | null;
}

// Parity reference: the @Input setters of NgImageSliderComponent in both original packages.
// Each function receives whatever the consumer bound (any type) and returns the value to use.
// Recorded behaviour: src/parity-fixtures; intentional differences are marked DEV-xx.

/** Tile size used when `imageSize` doesn't set one. */
export const DEFAULT_IMAGE_SIZE: Readonly<NormalizedImageSize> = { width: 205, height: 205, space: 3 };
export const DEFAULT_ANIMATION_SPEED = 1;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const has = (o: Record<string, unknown>, key: string) => Object.prototype.hasOwnProperty.call(o, key);
const isSize = (v: unknown): v is number | string => typeof v === 'number' || typeof v === 'string';

export function normalizeImageSize(value: unknown): NormalizedImageSize {
  const size = { ...DEFAULT_IMAGE_SIZE };
  if (!isObject(value)) {
    return size;
  }
  const { space, width, height } = value;
  if (typeof space === 'number' && space > -1) size.space = space;
  if (has(value, 'width') && isSize(width)) size.width = width;
  if (has(value, 'height') && isSize(height)) size.height = height;
  return size;
}

/** Seconds per slide animation, 0.1–5; anything else falls back to 1. */
export function normalizeAnimationSpeed(value: unknown): number {
  return typeof value === 'number' && value >= 0.1 && value <= 5 ? value : DEFAULT_ANIMATION_SPEED;
}

/** Items moved per arrow press, rounded; below 1 becomes 1 (DEV-05). */
export function normalizeSlideImage(value: unknown): number {
  if (typeof value !== 'number' || !value) {
    return 1;
  }
  return Math.max(1, Math.round(value));
}

/**
 * `autoSlide`: seconds (1–5, rounded), `true` (= 1 s), or `{ interval, stopOnHover }`.
 * As in the originals, other positive numbers are used as given (10 = 10 s).
 * Negative or invalid values mean off (DEV-04).
 */
export function normalizeAutoSlide(value: unknown): NormalizedAutoSlide {
  const off: NormalizedAutoSlide = { intervalMs: 0, stopOnHover: true };
  if (!value) {
    return off;
  }
  let seconds: number;
  let stopOnHover = true;
  if (typeof value === 'number') {
    seconds = value >= 1 && value <= 5 ? Math.round(value) : value;
  } else if (typeof value === 'boolean') {
    seconds = 1;
  } else if (isObject(value)) {
    const interval = Math.round(value['interval'] as number);
    if (!(interval >= 1 && interval <= 5)) {
      return off;
    }
    seconds = interval;
    stopOnHover = has(value, 'stopOnHover') ? Boolean(value['stopOnHover']) : true;
  } else {
    return off;
  }
  const intervalMs = seconds * 1000;
  return intervalMs > 0 && Number.isFinite(intervalMs) ? { intervalMs, stopOnHover } : off;
}

/** Only an explicit boolean changes it; anything else keeps the arrows visible. */
export function normalizeShowArrow(value: unknown): boolean {
  return typeof value === 'boolean' ? value : true;
}

/** Case-insensitive; anything other than DESC is ASC (DEV-06). */
export function normalizeOrderType(value: unknown): OrderType {
  return typeof value === 'string' && value.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';
}

/** Index of the tile marked as selected; -1 = none. */
export function normalizeDefaultActiveImage(value: unknown): number {
  return typeof value === 'number' && value > -1 ? value : -1;
}

const DIRECTIONS: readonly TextDirection[] = ['ltr', 'rtl', 'auto'];

export function normalizeDirection(value: unknown): TextDirection {
  return DIRECTIONS.includes(value as TextDirection) ? (value as TextDirection) : 'ltr';
}

export function normalizeFallbackImage(value: unknown): NormalizedFallbackImage {
  const pick = (key: string) => (isObject(value) && typeof value[key] === 'string' ? (value[key] as string) : null);
  return { image: pick('image'), thumbImage: pick('thumbImage') };
}
