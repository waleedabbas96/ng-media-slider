// Edge cases the parity recordings don't reach. Behaviour here is our own design,
// not copied from the originals.

import { sliderKeyAction, lightboxKeyAction } from './keyboard';
import { lightboxStep } from './lightbox-state';
import { detectMedia, fileExtension, youtubeId } from './media-detect';
import {
  normalizeAutoSlide,
  normalizeDirection,
  normalizeFallbackImage,
  normalizeImageSize,
} from './normalize-inputs';
import { hasOrderKey, orderItems } from './ordering';
import {
  finiteNext,
  finitePositionForIndex,
  finitePrev,
  infiniteOrder,
  infiniteStep,
  measureTrack,
  visibleIndex,
} from './track-engine';

const SIZE = { width: 200, height: 100, space: 0 };

describe('measureTrack edge cases', () => {
  it('resolves px and number sizes on the server (no viewport)', () => {
    const m = measureTrack({ width: '300px', height: 150, space: 2 }, 4, 0, null);
    expect(m).toMatchObject({ tileWidth: 300, tileHeight: 150, step: 304, trackWidth: 1216 });
  });

  it('falls back to 205px for % sizes without a reference', () => {
    const m = measureTrack({ width: '50%', height: '50%', space: 0 }, 1, 0, null);
    expect(m).toMatchObject({ tileWidth: 205, tileHeight: 205 });
  });

  it('falls back to 205px for 0 and unparseable sizes', () => {
    expect(measureTrack({ width: 0, height: 'abc', space: 0 }, 1, 1000, 800)).toMatchObject({ tileWidth: 205, tileHeight: 205 });
  });

  it('treats a plain numeric string as px', () => {
    expect(measureTrack({ width: '320', height: '180', space: 0 }, 1, 1000, 800)).toMatchObject({ tileWidth: 320, tileHeight: 180 });
  });

  it('handles an empty slider', () => {
    expect(measureTrack(SIZE, 0, 1000, 800).trackWidth).toBe(0);
  });
});

describe('finite movement edge cases', () => {
  const m = measureTrack(SIZE, 10, 1000, 800); // track 2000, max offset -1000

  it('never returns -0', () => {
    expect(Object.is(finitePrev(-200, m, 1), 0)).toBe(true);
    expect(Object.is(finitePositionForIndex(0, m), 0)).toBe(true);
  });

  it('does not move when nothing overflows', () => {
    const small = measureTrack(SIZE, 2, 1000, 800);
    expect(finiteNext(0, small, 1)).toBe(0);
  });

  it('clamps the resize position to the end of the track', () => {
    expect(finitePositionForIndex(9, m)).toBe(-1000);
    expect(finitePositionForIndex(-3, m)).toBe(0);
  });

  it('returns 0 as the visible index when the step is 0', () => {
    expect(visibleIndex(-100, { ...m, step: 0 })).toBe(0);
  });
});

describe('infinite edge cases', () => {
  it('returns an empty order and index 0 with no items', () => {
    expect(infiniteOrder(0, 1, 0)).toEqual([]);
    expect(infiniteStep(0, 1, 0, 'next')).toBe(0);
  });

  it('wraps when slideBy is larger than the item count', () => {
    expect(infiniteOrder(2, 3, 0)).toEqual([1, 0, 1, 0, 1]);
    expect(infiniteStep(2, 3, 0, 'next')).toBe(1);
    expect(infiniteStep(2, 3, 0, 'prev')).toBe(1);
  });
});

describe('media detection edge cases', () => {
  it('reads extensions from data URIs, paths, queries and fragments', () => {
    expect(fileExtension('data:video/webm;base64,AAAA')).toBe('webm');
    expect(fileExtension('https://cdn.example.com/a.b/clip.MP4?x=1#t')).toBe('mp4');
    expect(fileExtension('https://cdn.example.com/a.b/clip')).toBe('');
  });

  it('detects base64 webm as video', () => {
    expect(detectMedia('data:video/webm;base64,AAAA', { context: 'lightbox', autoplay: false, controls: true }).kind).toBe('video');
  });

  it('returns the YouTube id, or null', () => {
    expect(youtubeId('https://youtu.be/6pxRHBw-k8M')).toBe('6pxRHBw-k8M');
    expect(youtubeId('https://example.com/a.jpg')).toBeNull();
  });

  it('builds an autoplay embed without controls', () => {
    expect(detectMedia('https://youtu.be/6pxRHBw-k8M', { context: 'lightbox', autoplay: true, controls: false }).src).toBe(
      'https://www.youtube.com/embed/6pxRHBw-k8M?autoplay=1&enablejsapi=1&controls=0',
    );
  });
});

describe('input normalisation edge cases', () => {
  it('ignores non-object image sizes', () => {
    expect(normalizeImageSize('400px')).toEqual({ width: 205, height: 205, space: 3 });
  });

  it('turns autoSlide off for unsupported types', () => {
    expect(normalizeAutoSlide(Symbol('x'))).toEqual({ intervalMs: 0, stopOnHover: true });
    expect(normalizeAutoSlide(() => 2)).toEqual({ intervalMs: 0, stopOnHover: true });
  });

  it('keeps fractional seconds outside 1–5 as given, like the originals', () => {
    expect(normalizeAutoSlide(0.5).intervalMs).toBe(500);
  });

  it('coerces stopOnHover to a boolean', () => {
    expect(normalizeAutoSlide({ interval: 2, stopOnHover: 0 }).stopOnHover).toBe(false);
  });

  it('falls back to ltr for unknown directions', () => {
    expect(normalizeDirection('sideways')).toBe('ltr');
  });

  it('ignores non-string fallback images', () => {
    expect(normalizeFallbackImage({ image: 42, thumbImage: 'ok.jpg' })).toEqual({ image: null, thumbImage: 'ok.jpg' });
  });
});

describe('ordering edge cases', () => {
  it('reports whether any item has an order key', () => {
    expect(hasOrderKey([{}, { order: undefined }])).toBe(true);
    expect(hasOrderKey([{}, {}])).toBe(false);
  });

  it('handles an empty list', () => {
    expect(orderItems([], 'ASC')).toEqual([]);
  });
});

describe('keyboard and lightbox edge cases', () => {
  it('ignores keys other than arrows and Escape', () => {
    expect(sliderKeyAction('Enter', { arrowKeyMove: true, lightboxOpen: false })).toBeNull();
    expect(sliderKeyAction('Escape', { arrowKeyMove: true, lightboxOpen: false })).toBeNull();
    expect(lightboxKeyAction('Tab', { arrowKeyMove: true })).toBeNull();
  });

  it('is case-insensitive', () => {
    expect(sliderKeyAction('ARROWRIGHT', { arrowKeyMove: true, lightboxOpen: false })).toBe('next');
  });

  it('moves back from the last image without infinite', () => {
    expect(lightboxStep(3, 4, 'prev', false)).toEqual({ index: 2, emit: 'lightbox previous' });
  });
});
