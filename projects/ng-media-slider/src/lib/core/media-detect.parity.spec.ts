import { MediaCase, v10 } from '../../parity-fixtures/fixtures';
import { DetectedMedia, detectMedia } from './media-detect';

/** Expected result: the recorded original, except for the documented deviations. */
function expected(c: MediaCase): DetectedMedia {
  const { url, showVideo, videoAutoPlay, showVideoControls } = c.input;

  // DEV-01: .webm / .ogg are videos (the originals only knew .mp4 and showed them as broken images).
  if (/\.(webm|ogg)([?#]|$)/i.test(url)) {
    return { kind: 'video', src: url };
  }

  // DEV-02: YouTube Shorts URLs are recognised (the originals passed the page URL to <img>).
  const shorts = /youtube\.com\/shorts\/([\w-]{11})/.exec(url);
  if (shorts) {
    const id = shorts[1];
    return showVideo
      ? {
          kind: 'youtube',
          src: `https://www.youtube.com/embed/${id}?autoplay=${videoAutoPlay ? 1 : 0}&enablejsapi=1&controls=${showVideoControls ? 1 : 0}`,
        }
      : { kind: 'image', src: `https://img.youtube.com/vi/${id}/0.jpg` };
  }

  return { kind: c.output.kind, src: c.output.src };
}

describe('detectMedia (parity with ng-image-slider)', () => {
  for (const c of v10.media) {
    const { url, showVideo, videoAutoPlay, showVideoControls } = c.input;
    const label = `${showVideo ? 'lightbox' : 'tile'} autoplay=${videoAutoPlay} controls=${showVideoControls}: ${url}`;
    it(label, () => {
      const result = detectMedia(url, {
        context: showVideo ? 'lightbox' : 'tile',
        autoplay: videoAutoPlay,
        controls: showVideoControls,
      });
      expect({ kind: result.kind, src: result.src }).toEqual(expected(c));
    });
  }
});
