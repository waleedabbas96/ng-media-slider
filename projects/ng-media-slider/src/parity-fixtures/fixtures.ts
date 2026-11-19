// Typed access to the golden fixtures recorded by tools/parity/record.mjs.
// Only parity specs import this file; it is not part of the published library.

import v10Json from './v10.json';
import v16Json from './v16.json';

/** JSON cannot hold `undefined`; the recorder writes this marker instead. */
export const UNDEFINED_MARKER = '__undefined__';
export const fromFixture = (value: unknown): unknown => (value === UNDEFINED_MARKER ? undefined : value);

export interface MediaCase {
  input: { url: string; showVideo: boolean; videoAutoPlay: boolean; showVideoControls: boolean };
  output: { kind: 'image' | 'video' | 'youtube'; src: string; extension: string };
}

export interface InputCases {
  supported: boolean;
  defaults?: Record<string, unknown>;
  cases?: { input: unknown; output: Record<string, unknown> }[];
}

export interface OrderingCase {
  name: string;
  type: 'ASC' | 'DESC';
  input: { id: string; order?: number | null }[];
  output: string[];
  mutatesInput: boolean;
}

export interface LayoutCase {
  scenario: { name: string; images: number; containerWidth: number; platform?: string; inputs?: Record<string, unknown> };
  output: {
    containerWidth: number;
    tileWidth: number;
    tileHeight: number;
    space: number;
    step: number;
    trackWidth: number;
    leftPos: number;
    prevDisable: boolean;
    nextDisable: boolean;
    autoSlideIntervalsMs: number[];
  };
}

export interface SliderSnapshot {
  leftPos: number;
  effectStyle: string;
  prevDisable: boolean;
  nextDisable: boolean;
  visibleIndex: number;
  order: number[];
  pendingTimersMs?: number[];
}

export interface NavigationCase {
  scenario: { name: string; images: number; containerWidth: number; inputs?: Record<string, unknown>; actions: ('next' | 'prev')[] };
  steps: {
    action: 'init' | 'next' | 'prev';
    animating?: SliderSnapshot;
    settled: SliderSnapshot;
    arrowClick?: { action: 'next' | 'previous'; prevDisable?: boolean; nextDisable?: boolean }[];
  }[];
}

export interface ResizeCase {
  nextsBeforeResize: number;
  before: SliderSnapshot;
  after: SliderSnapshot;
}

export interface SwipeCase {
  input: { dx: number; dy: number; dt: number };
  output: 'next' | 'prev' | null;
}

export interface LightboxSnapshot {
  index: number;
  marginLeft: number;
  prevDisable: boolean;
  nextDisable: boolean;
  title: string;
  total: number;
  showLoading: boolean;
}

export interface LightboxCase {
  scenario: { name: string; images: number; start: number; inputs?: Record<string, unknown>; actions: ('next' | 'prev')[] };
  steps: {
    action: 'open' | 'next' | 'prev';
    animating?: LightboxSnapshot;
    settled: LightboxSnapshot;
    emitted?: string[];
    bodyOverflow?: string;
  }[];
}

export interface ParityFixture {
  source: string;
  media: MediaCase[];
  inputs: Record<string, InputCases>;
  ordering: { cases: OrderingCase[]; sliderMutatesConsumerImages: boolean };
  layout: LayoutCase[];
  navigation: NavigationCase[];
  resize: ResizeCase[];
  swipe: { slider: SwipeCase[]; lightbox: SwipeCase[] };
  keyboard: {
    slider: { input: { key: string; arrowKeyMove: boolean; lightboxOpen: boolean }; output: string[] }[];
    lightbox: { input: { key: string; arrowKeyMove: boolean }; output: string[] }[];
  };
  lightbox: LightboxCase[];
  service: {
    isBase64: { input: string; output: boolean }[];
    base64FileExtension: { input: string; output: string }[];
  };
  clicks: {
    input: { imagePopup: boolean; clicked: number };
    afterClick: { lightboxOpen: boolean; activeIndex: number; imageClick: number[] };
    afterClose: { lightboxOpen: boolean; lightboxClose: number };
  }[];
}

/** ng-image-slider@10.0.0: the primary reference. */
export const v10 = v10Json as unknown as ParityFixture;
/** ng-image-slider-v16@1.0.1 (same source as ng-image-slider@7.0.1). */
export const v16 = v16Json as unknown as ParityFixture;
