import { isVideoItem, lightboxSource, tileSource } from './tile-source';

describe('tile-source', () => {
  it('picks the tile URL in thumbImage → posterImage → video order', () => {
    expect(tileSource({ thumbImage: 't', posterImage: 'p', video: 'v' })).toBe('t');
    expect(tileSource({ posterImage: 'p', video: 'v' })).toBe('p');
    expect(tileSource({ video: 'v' })).toBe('v');
    expect(tileSource({ image: 'i' })).toBe('');
  });

  it('picks the lightbox URL in image → video order', () => {
    expect(lightboxSource({ image: 'i', video: 'v' })).toBe('i');
    expect(lightboxSource({ video: 'v' })).toBe('v');
    expect(lightboxSource({ thumbImage: 't' })).toBe('');
  });

  it('treats posterImage or video as a video item', () => {
    expect(isVideoItem({ video: 'v' })).toBe(true);
    expect(isVideoItem({ posterImage: 'p' })).toBe(true);
    expect(isVideoItem({ image: 'i' })).toBe(false);
  });
});
