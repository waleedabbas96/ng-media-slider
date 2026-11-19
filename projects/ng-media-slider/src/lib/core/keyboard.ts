export type KeyAction = 'next' | 'prev' | 'close' | null;

/**
 * Slider keys: ←/→ move the slider while the lightbox is closed (if `arrowKeyMove`),
 * Escape closes an open lightbox.
 * Parity reference: `NgImageSliderComponent.handleKeyboardEvent()`.
 */
export function sliderKeyAction(key: string, state: { arrowKeyMove: boolean; lightboxOpen: boolean }): KeyAction {
  const k = key.toLowerCase();
  if (k === 'escape') {
    return state.lightboxOpen ? 'close' : null;
  }
  if (state.lightboxOpen || !state.arrowKeyMove) {
    return null;
  }
  if (k === 'arrowright') return 'next';
  if (k === 'arrowleft') return 'prev';
  return null;
}

/**
 * Lightbox keys: ←/→ move (if `arrowKeyMove`), Escape always closes (DEV-11).
 * Parity reference: `SliderLightboxComponent.handleKeyboardEvent()`.
 */
export function lightboxKeyAction(key: string, state: { arrowKeyMove: boolean }): KeyAction {
  const k = key.toLowerCase();
  if (k === 'escape') return 'close';
  if (!state.arrowKeyMove) return null;
  if (k === 'arrowright') return 'next';
  if (k === 'arrowleft') return 'prev';
  return null;
}
