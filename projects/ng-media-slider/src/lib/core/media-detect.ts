export type MediaKind = 'image' | 'video' | 'youtube';

export interface MediaOptions {
  /** `tile` shows a YouTube thumbnail; `lightbox` embeds the player. */
  context: 'tile' | 'lightbox';
  /** Start YouTube playback automatically (lightbox). */
  autoplay: boolean;
  /** Show player controls. */
  controls: boolean;
}

export interface DetectedMedia {
  kind: MediaKind;
  /** URL to bind: the image/video URL, a YouTube thumbnail, or a YouTube embed URL. */
  src: string;
  /** The 11-character video ID, for YouTube URLs. */
  youtubeId?: string;
}

/**
 * The originals' YouTube pattern, plus `shorts/` (DEV-02). The ID is the second group
 * and only counts when it is exactly 11 characters.
 */
const YOUTUBE_URL = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|shorts\/|watch\?v=|&v=|\?v=)([^#&?]*).*/;
const YOUTUBE_ID = /^[\w-]{11}$/;

/** Video extensions. The originals only knew mp4; webm and ogg added (DEV-01). */
const VIDEO_EXTENSIONS = new Set(['mp4', 'webm', 'ogg']);

/** Returns the 11-character YouTube video ID of a URL, or null. */
export function youtubeId(url: string): string | null {
  const id = YOUTUBE_URL.exec(url)?.[2];
  return id && YOUTUBE_ID.test(id) ? id : null;
}

/** Lower-case file extension of a URL or `data:` URI, ignoring query and fragment. */
export function fileExtension(url: string): string {
  const dataUri = /^data:[a-z]+\/([\w.+-]+)[;,]/i.exec(url);
  if (dataUri) {
    return dataUri[1].toLowerCase();
  }
  const path = url.split(/[?#]/)[0];
  const dot = path.lastIndexOf('.');
  return dot >= 0 && dot > path.lastIndexOf('/') ? path.slice(dot + 1).toLowerCase() : '';
}

/**
 * Works out how to show a slide URL:
 * - YouTube: a thumbnail in tiles, an embedded player in the lightbox.
 * - `.mp4` / `.webm` / `.ogg` (or a matching `data:` URI): video.
 * - Anything else: image.
 *
 * Parity reference: `SliderCustomImageComponent.setUrl()` in both original packages.
 * The embed URL keeps the originals' parameters so existing CSP rules still match.
 */
export function detectMedia(url: string, options: MediaOptions): DetectedMedia {
  const id = youtubeId(url);
  if (id) {
    if (options.context === 'tile') {
      return { kind: 'image', src: `https://img.youtube.com/vi/${id}/0.jpg`, youtubeId: id };
    }
    const params = `autoplay=${options.autoplay ? 1 : 0}&enablejsapi=1&controls=${options.controls ? 1 : 0}`;
    return { kind: 'youtube', src: `https://www.youtube.com/embed/${id}?${params}`, youtubeId: id };
  }
  return { kind: VIDEO_EXTENSIONS.has(fileExtension(url)) ? 'video' : 'image', src: url };
}
