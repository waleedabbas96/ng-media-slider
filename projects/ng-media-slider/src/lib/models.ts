/** One slide. Same shape as `ng-image-slider` / `ng-image-slider-v16` image objects. */
export interface SliderItem {
  /** Full-size image shown in the lightbox (URL or `data:image/...;base64,...`). */
  image?: string;
  /** Image shown in the slider tile. */
  thumbImage?: string;
  /** YouTube URL or MP4 URL / base64 string. */
  video?: string;
  /** Tile image for a video item. */
  posterImage?: string;
  /** Caption and `title` attribute. Also used as `alt` when `alt` is missing. */
  title?: string;
  /** Alternative text. Also used as `title` when `title` is missing. */
  alt?: string;
  /** Sort key; enables ordering via `orderType`. */
  order?: number;
}

/** Tile size. Numbers are px; strings may be `'Npx'` or `'N%'`. */
export interface ImageSize {
  width?: number | string;
  height?: number | string;
  /** Horizontal margin on each side of a tile, in px. */
  space?: number;
}

export interface AutoSlideConfig {
  /** Seconds between slides (1–5). */
  interval: number;
  /** Pause while hovering. Default `true`. */
  stopOnHover?: boolean;
}

/** Accepted by the `autoSlide` input: seconds (1–5), `true` (= 1 s), or a config object. */
export type AutoSlideInput = number | boolean | AutoSlideConfig;

export interface FallbackImage {
  /** Used in the lightbox when `image` fails to load. */
  image?: string;
  /** Used in tiles when `thumbImage` fails to load. */
  thumbImage?: string;
}

export type OrderType = 'ASC' | 'DESC';
export type TextDirection = 'ltr' | 'rtl' | 'auto';

/** Payload of the `arrowClick` output (unchanged from ng-image-slider). */
export interface ArrowClickEvent {
  action: 'next' | 'previous';
  /** Present only when `infinite` is false. */
  prevDisable?: boolean;
  /** Present only when `infinite` is false. */
  nextDisable?: boolean;
}

/** Payload of the `lightboxArrowClick` output (unchanged from ng-image-slider). */
export type LightboxArrowEvent = 'lightbox next' | 'lightbox previous';
