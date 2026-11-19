import { LightboxArrowEvent } from '../models';

export interface LightboxStep {
  index: number;
  /** Output payload to emit, or null when nothing moved. */
  emit: LightboxArrowEvent | null;
}

const NEXT: LightboxArrowEvent = 'lightbox next';
const PREV: LightboxArrowEvent = 'lightbox previous';

/**
 * Index after a lightbox arrow press. With `infinite`, it wraps around (DEV-12).
 * Parity reference: `prevImageLightbox()` / `nextImageLightbox()`.
 */
export function lightboxStep(index: number, total: number, direction: 'next' | 'prev', infinite: boolean): LightboxStep {
  if (total <= 1) {
    return { index, emit: null };
  }
  if (direction === 'next') {
    if (index < total - 1) return { index: index + 1, emit: NEXT };
    return infinite ? { index: 0, emit: NEXT } : { index, emit: null };
  }
  if (index > 0) return { index: index - 1, emit: PREV };
  return infinite ? { index: total - 1, emit: PREV } : { index, emit: null };
}

/**
 * Arrow disabled flags at rest. A single image disables both arrows, even with `infinite`.
 * Parity reference: `applyButtonDisableCondition()`.
 */
export function lightboxArrowState(
  index: number,
  total: number,
  infinite: boolean,
): { prevDisable: boolean; nextDisable: boolean } {
  if (total <= 1) {
    return { prevDisable: true, nextDisable: true };
  }
  if (infinite) {
    return { prevDisable: false, nextDisable: false };
  }
  return { prevDisable: index <= 0, nextDisable: index >= total - 1 };
}
