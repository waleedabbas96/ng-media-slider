// Records "golden" behaviour of the two original packages into JSON fixtures.
//
// It loads the vendored compiled bundles (tools/parity/vendor), creates the
// original component classes directly (no rendering), drives their methods
// with stubbed timers, window size and DOM sizes, and writes what they produce
// to projects/ng-media-slider/src/parity-fixtures/<version>.json.
//
// Usage: npm run parity:record
//
// The fixtures are committed. Re-run only if a scenario is added here.

import '@angular/compiler'; // needed to evaluate partial (ɵɵngDeclare*) declarations
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, '../../projects/ng-media-slider/src/parity-fixtures');

const VERSIONS = [
  { id: 'v10', label: 'ng-image-slider@10.0.0', file: 'vendor/v10/ng-image-slider.mjs' },
  { id: 'v16', label: 'ng-image-slider-v16@1.0.1 (= ng-image-slider@7.0.1 source)', file: 'vendor/v16/ng-image-slider-v16.mjs' },
];

// ---------------------------------------------------------------- stubs

/** Manual timer queue so animations can be observed mid-flight and then flushed. */
const timers = {
  queue: [],
  intervals: [],
  install() {
    globalThis.setTimeout = (fn, ms = 0) => {
      this.queue.push({ fn, ms });
      return this.queue.length;
    };
    globalThis.clearTimeout = () => {};
    globalThis.setInterval = (fn, ms) => {
      const id = this.intervals.length + 1;
      this.intervals.push({ id, fn, ms, cleared: false });
      return id;
    };
    globalThis.clearInterval = (id) => {
      const t = this.intervals.find((i) => i.id === id);
      if (t) t.cleared = true;
    };
  },
  reset() {
    this.queue = [];
    this.intervals = [];
  },
  /** Runs queued timeouts in delay order (stable), including ones queued while flushing. */
  flush() {
    let guard = 0;
    while (this.queue.length && guard++ < 1000) {
      const batch = this.queue.splice(0).sort((a, b) => a.ms - b.ms);
      for (const t of batch) t.fn();
    }
  },
  pendingDelays() {
    return this.queue.map((t) => t.ms);
  },
  activeIntervals() {
    return this.intervals.filter((i) => !i.cleared).map((i) => i.ms);
  },
};

function installWindow(innerWidth = 1200, innerHeight = 800) {
  globalThis.window = { innerWidth, innerHeight };
}

function installDocument() {
  globalThis.document = {
    getElementById: () => null,
    getElementsByTagName: () => [],
  };
}

const sanitizer = {
  bypassSecurityTrustResourceUrl: (url) => ({ __trusted: String(url) }),
};
const trustedToString = (v) => (v && typeof v === 'object' && '__trusted' in v ? v.__trusted : v);

function makeElRef() {
  return { nativeElement: { ownerDocument: { body: { style: { overflow: '' } } } } };
}
const cdRef = { detectChanges() {}, markForCheck() {} };

/** Captures emissions from an EventEmitter-like output. */
function capture(emitter) {
  const values = [];
  emitter.subscribe((v) => values.push(v === undefined ? null : v));
  return values;
}

// ---------------------------------------------------------------- loader

async function load(version) {
  const src = readFileSync(join(here, version.file), 'utf8');
  // The bundles only export the slider, module and service; the media and
  // lightbox classes are needed too. Write a copy that also exports them.
  const patched = `${src}\nexport { SliderCustomImageComponent as __Media, SliderLightboxComponent as __Lightbox };\n`;
  const cacheDir = join(here, '.cache');
  mkdirSync(cacheDir, { recursive: true });
  const file = join(cacheDir, `${version.id}.mjs`);
  writeFileSync(file, patched);
  return import(pathToFileURL(file).href);
}

// ---------------------------------------------------------------- scenarios

const IMG = (n) =>
  Array.from({ length: n }, (_, i) => ({ thumbImage: `t${i}.jpg`, image: `i${i}.jpg`, title: `Item ${i}` }));

function makeSlider(mod, { platform = 'browser' } = {}) {
  const service = new mod.NgImageSliderService();
  return new mod.NgImageSliderComponent(cdRef, platform, service, makeElRef());
}

/** Mimics Angular's first change detection + view init for the slider. */
function initSlider(mod, { inputs = {}, images, containerWidth = 1000, platform = 'browser' }) {
  timers.reset();
  const c = makeSlider(mod, { platform });
  for (const [k, v] of Object.entries(inputs)) c[k] = v;
  c.images = images;
  c.ngOnChanges({ images: { previousValue: undefined, currentValue: images, firstChange: true } });
  c.ngOnInit();
  c.sliderMain = { nativeElement: { offsetWidth: containerWidth } };
  c.imageDiv = { nativeElement: { offsetWidth: 1 } };
  c.ngAfterViewInit();
  return c;
}

function sliderState(c) {
  return {
    leftPos: c.leftPos,
    effectStyle: c.effectStyle,
    prevDisable: c.sliderPrevDisable,
    nextDisable: c.sliderNextDisable,
    visibleIndex: c.visiableImageIndex,
    order: c.imageObj.map((i) => i.index),
  };
}

function layoutState(c) {
  return {
    containerWidth: c.sliderMainDivWidth,
    tileWidth: c.sliderImageWidth,
    tileHeight: c.sliderImageHeight,
    space: c.imageMargin,
    step: c.sliderImageSizeWithPadding,
    trackWidth: c.imageParentDivWidth,
    leftPos: c.leftPos,
    prevDisable: c.sliderPrevDisable,
    nextDisable: c.sliderNextDisable,
    autoSlideIntervalsMs: timers.activeIntervals(),
  };
}

function recordMedia(mod) {
  const urls = [
    'assets/a.jpg', 'a.JPEG', 'a.png?x=1', 'a.gif#frag', 'a.webp', 'a.avif', 'a.svg',
    'https://cdn.example.com/x/image', 'a.mp4', 'A.MP4?t=2', 'a.webm', 'a.ogg',
    'data:image/png;base64,iVBORw0KGgo=', 'data:image/jpeg;base64,/9j/4AAQ', 'data:image/webp;base64,UklGR',
    'data:video/mp4;base64,AAAAIGZ0eXA=',
    'https://youtu.be/6pxRHBw-k8M', 'https://www.youtube.com/watch?v=6pxRHBw-k8M',
    'https://www.youtube.com/watch?feature=share&v=6pxRHBw-k8M', 'https://www.youtube.com/embed/6pxRHBw-k8M',
    'https://www.youtube.com/v/6pxRHBw-k8M', 'https://youtu.be/6pxRHBw-k8M?t=30',
    'https://www.youtube.com/shorts/6pxRHBw-k8M', 'https://www.youtube-nocookie.com/embed/6pxRHBw-k8M',
    'https://youtu.be/tooShort', 'https://vimeo.com/76979871',
  ];
  const cases = [];
  for (const url of urls) {
    for (const showVideo of [false, true]) {
      for (const videoAutoPlay of [false, true]) {
        for (const showVideoControls of [1, 0]) {
          timers.reset();
          const m = new mod.__Media(new mod.NgImageSliderService(), sanitizer, globalThis.document);
          Object.assign(m, { imageUrl: url, showVideo, videoAutoPlay, showVideoControls });
          m.ngOnChanges({ imageUrl: { firstChange: true, currentValue: url } });
          cases.push({
            input: { url, showVideo, videoAutoPlay, showVideoControls: showVideoControls === 1 },
            output: { kind: m.type, src: trustedToString(m.fileUrl), extension: m.fileExtension },
          });
        }
      }
    }
  }
  return cases;
}

function recordInputs(mod) {
  const fieldsFor = {
    imageSize: (c) => ({ space: c.imageMargin, width: c.sliderImageReceivedWidth, height: c.sliderImageReceivedHeight }),
    animationSpeed: (c) => ({ speed: c.speed, effectStyle: c.effectStyle }),
    slideImage: (c) => ({ slideBy: c.slideImageCount }),
    autoSlide: (c) => ({ intervalMs: c.autoSlideCount, stopOnHover: c.stopSlideOnHover }),
    showArrow: (c) => ({ showArrow: c.showArrowButton }),
    orderType: (c) => ({ orderType: c.sliderOrderType }),
    defaultActiveImage: (c) => ({ activeIndex: c.activeImageIndex }),
    direction: (c) => ({ direction: c.textDirection }),
    fallbackImage: (c) => ({ image: c.fallbackMainImage ?? null, thumbImage: c.fallbackThumbImage ?? null }),
  };
  const values = {
    imageSize: [
      undefined, null, {}, { space: 4 }, { space: 0 }, { space: -1 }, { space: '4' },
      { width: 400, height: 300 }, { width: '400px', height: '300px' }, { width: '20%', height: '50%' },
      { width: '300', height: '150' }, { width: 'abc' }, { width: 0 }, { width: '400px', height: '300px', space: 10 },
    ],
    animationSpeed: [undefined, null, 0, 0.05, 0.1, 0.5, 1, 2.5, 5, 5.1, -1, '2'],
    slideImage: [undefined, null, 0, 1, 2, 2.4, 2.6, 3, -1, '2'],
    autoSlide: [
      undefined, null, false, true, 0, 1, 2, 2.6, 5, 6, 10, -1, '2',
      { interval: 2 }, { interval: 2, stopOnHover: false }, { interval: 2, stopOnHover: true },
      { interval: 0 }, { interval: 7 }, { stopOnHover: false }, { interval: '3' },
    ],
    showArrow: [undefined, null, true, false, 0, 'false'],
    orderType: [undefined, null, 'ASC', 'DESC', 'desc', 'asc', 'random', 1],
    defaultActiveImage: [undefined, null, -1, 0, 2, '2'],
    direction: [undefined, null, '', 'ltr', 'rtl', 'auto'],
    fallbackImage: [undefined, null, {}, { image: 'f.jpg' }, { thumbImage: 'ft.jpg' }, { image: 'f.jpg', thumbImage: 'ft.jpg' }],
  };
  const out = {};
  for (const [name, list] of Object.entries(values)) {
    const probe = makeSlider(mod);
    if (!(name in probe) && !Object.getOwnPropertyDescriptor(Object.getPrototypeOf(probe), name)) {
      out[name] = { supported: false };
      continue;
    }
    out[name] = {
      supported: true,
      defaults: fieldsFor[name](probe),
      cases: list.map((value) => {
        const c = makeSlider(mod);
        c[name] = value;
        return { input: value === undefined ? '__undefined__' : value, output: fieldsFor[name](c) };
      }),
    };
  }
  return out;
}

function recordOrdering(mod) {
  const service = new mod.NgImageSliderService();
  const sets = {
    allOrdered: [{ id: 'a', order: 3 }, { id: 'b', order: 1 }, { id: 'c', order: 2 }],
    someUnordered: [{ id: 'a' }, { id: 'b', order: 2 }, { id: 'c' }, { id: 'd', order: 1 }],
    zeroAndNull: [{ id: 'a', order: 0 }, { id: 'b', order: null }, { id: 'c', order: 1 }],
    ties: [{ id: 'a', order: 1 }, { id: 'b', order: 1 }, { id: 'c', order: 0.5 }],
    negative: [{ id: 'a', order: -1 }, { id: 'b', order: 2 }],
  };
  const cases = [];
  for (const [name, arr] of Object.entries(sets)) {
    for (const type of ['ASC', 'DESC']) {
      const input = structuredClone(arr);
      const result = service.orderArray(input, type);
      cases.push({ name, type, input: arr, output: result.map((i) => i.id), mutatesInput: result === input });
    }
  }
  // Slider-level: does setting images mutate the consumer's array/objects?
  const images = [{ thumbImage: 'b.jpg', order: 2 }, { thumbImage: 'a.jpg', order: 1 }];
  const before = JSON.stringify(images);
  initSlider(mod, { images });
  return { cases, sliderMutatesConsumerImages: JSON.stringify(images) !== before, mutatedTo: images };
}

function recordLayout(mod) {
  const scenarios = [
    { name: 'defaults', images: IMG(8), containerWidth: 1000 },
    { name: 'defaults-server', images: IMG(8), containerWidth: 1000, platform: 'server' },
    { name: 'px-size', images: IMG(8), containerWidth: 1000, inputs: { imageSize: { width: '300px', height: '200px', space: 5 } } },
    { name: 'percent-size', images: IMG(8), containerWidth: 1000, inputs: { imageSize: { width: '25%', height: '50%', space: 0 } } },
    { name: 'number-size', images: IMG(3), containerWidth: 1000, inputs: { imageSize: { width: 400, height: 250 } } },
    { name: 'fits-exactly', images: IMG(4), containerWidth: 844, inputs: { imageSize: { width: 205, space: 3 } } },
    { name: 'fewer-than-container', images: IMG(2), containerWidth: 1000 },
    { name: 'single-image', images: IMG(1), containerWidth: 1000 },
    { name: 'empty', images: [], containerWidth: 1000 },
    { name: 'infinite', images: IMG(6), containerWidth: 1000, inputs: { infinite: true } },
    { name: 'infinite-slide-2', images: IMG(6), containerWidth: 1000, inputs: { infinite: true, slideImage: 2 } },
    { name: 'autoslide-without-infinite', images: IMG(6), containerWidth: 1000, inputs: { autoSlide: 2 } },
    { name: 'autoslide-with-infinite', images: IMG(6), containerWidth: 1000, inputs: { infinite: true, autoSlide: 2 } },
  ];
  return scenarios.map((s) => {
    installWindow(1200, 800);
    const c = initSlider(mod, s);
    return { scenario: { ...s, images: s.images.length }, output: layoutState(c) };
  });
}

/** Runs next/prev actions; records state while animating and after timers flush. */
function recordNavigation(mod) {
  const scenarios = [
    { name: 'finite-basic', images: 8, containerWidth: 1000, actions: ['next', 'next', 'next', 'next', 'next', 'prev', 'prev', 'prev', 'prev', 'prev', 'prev'] },
    { name: 'finite-slide-3', images: 10, containerWidth: 1000, inputs: { slideImage: 3 }, actions: ['next', 'next', 'next', 'prev', 'prev'] },
    { name: 'finite-big-space', images: 8, containerWidth: 1000, inputs: { imageSize: { width: 200, space: 20 } }, actions: ['next', 'next', 'next'] },
    { name: 'finite-no-overflow', images: 3, containerWidth: 1000, actions: ['next', 'prev'] },
    { name: 'finite-slow', images: 8, containerWidth: 1000, inputs: { animationSpeed: 2.5 }, actions: ['next', 'prev'] },
    { name: 'infinite-basic', images: 5, containerWidth: 1000, inputs: { infinite: true }, actions: ['next', 'next', 'next', 'next', 'next', 'next', 'prev', 'prev'] },
    { name: 'infinite-slide-2', images: 6, containerWidth: 1000, inputs: { infinite: true, slideImage: 2 }, actions: ['next', 'next', 'prev', 'prev', 'prev'] },
  ];
  return scenarios.map((s) => {
    installWindow(1200, 800);
    const c = initSlider(mod, { ...s, images: IMG(s.images) });
    const arrowClicks = capture(c.arrowClick);
    const steps = [{ action: 'init', settled: sliderState(c) }];
    for (const action of s.actions) {
      c[action]();
      const animating = { ...sliderState(c), pendingTimersMs: timers.pendingDelays() };
      timers.flush();
      steps.push({ action, animating, settled: sliderState(c), arrowClick: arrowClicks.splice(0) });
    }
    return { scenario: s, steps };
  });
}

/** Position after a window resize part-way through (plan D5). */
function recordResize(mod) {
  return [0, 1, 2, 3].map((nexts) => {
    installWindow(1200, 800);
    const c = initSlider(mod, { images: IMG(10), containerWidth: 1000, inputs: { imageSize: { width: 200, space: 10 } } });
    for (let i = 0; i < nexts; i++) {
      c.next();
      timers.flush();
    }
    const before = sliderState(c);
    c.onResize();
    timers.flush();
    return { nextsBeforeResize: nexts, before, after: sliderState(c) };
  });
}

function recordSwipe(mod) {
  const RealDate = globalThis.Date;
  const cases = [
    { dx: -31, dy: 0, dt: 200 }, { dx: -30, dy: 0, dt: 200 }, { dx: 31, dy: 0, dt: 200 }, { dx: 120, dy: 10, dt: 500 },
    { dx: -100, dy: 33, dt: 200 }, { dx: -100, dy: 34, dt: 200 }, { dx: -100, dy: 0, dt: 999 }, { dx: -100, dy: 0, dt: 1000 },
    { dx: 0, dy: -200, dt: 200 },
  ];
  const run = (target, start, end) =>
    cases.map(({ dx, dy, dt }) => {
      const calls = [];
      let now = 1_000_000;
      globalThis.Date = class extends RealDate {
        getTime() {
          return now;
        }
      };
      const obj = target();
      obj.__calls = calls;
      const ev = (x, y) => ({ changedTouches: [{ pageX: x, pageY: y }] });
      start(obj, ev(500, 300));
      now += dt;
      end(obj, ev(500 + dx, 300 + dy));
      globalThis.Date = RealDate;
      return { input: { dx, dy, dt }, output: calls[0] ?? null };
    });

  const slider = run(
    () => {
      const c = makeSlider(mod);
      c.next = () => c.__calls.push('next');
      c.prev = () => c.__calls.push('prev');
      return c;
    },
    (c, e) => c.swipe(e, 'start'),
    (c, e) => c.swipe(e, 'end'),
  );
  const lightbox = run(
    () => {
      const l = new mod.__Lightbox(cdRef, sanitizer, makeElRef(), globalThis.document);
      l.nextImageLightbox = () => l.__calls.push('next');
      l.prevImageLightbox = () => l.__calls.push('prev');
      return l;
    },
    (l, e) => l.swipeLightboxImg(e, 'start'),
    (l, e) => l.swipeLightboxImg(e, 'end'),
  );
  return { slider, lightbox };
}

function recordKeyboard(mod) {
  const keys = ['ArrowRight', 'ArrowLeft', 'Escape', 'Enter'];
  const slider = [];
  for (const arrowKeyMove of [true, false]) {
    for (const lightboxOpen of [false, true]) {
      for (const key of keys) {
        const c = makeSlider(mod);
        const calls = [];
        c.next = () => calls.push('next');
        c.prev = () => calls.push('prev');
        c.close = () => calls.push('close');
        c.arrowKeyMove = arrowKeyMove;
        c.ligthboxShow = lightboxOpen;
        c.handleKeyboardEvent({ key });
        slider.push({ input: { key, arrowKeyMove, lightboxOpen }, output: calls });
      }
    }
  }
  const lightbox = [];
  for (const arrowKeyMove of [true, false]) {
    for (const key of keys) {
      const l = new mod.__Lightbox(cdRef, sanitizer, makeElRef(), globalThis.document);
      const calls = [];
      l.nextImageLightbox = () => calls.push('next');
      l.prevImageLightbox = () => calls.push('prev');
      l.closeLightbox = () => calls.push('close');
      l.arrowKeyMove = arrowKeyMove;
      l.handleKeyboardEvent({ key });
      lightbox.push({ input: { key, arrowKeyMove }, output: calls });
    }
  }
  return { slider, lightbox };
}

function recordLightbox(mod) {
  const scenarios = [
    { name: 'from-0', images: 4, start: 0, actions: ['next', 'next', 'next', 'next', 'prev'] },
    { name: 'from-last', images: 4, start: 3, actions: ['next', 'prev', 'prev', 'prev', 'prev'] },
    { name: 'infinite-flag', images: 3, start: 2, inputs: { infinite: true }, actions: ['next', 'prev', 'prev', 'prev'] },
    { name: 'single', images: 1, start: 0, actions: ['next', 'prev'] },
    { name: 'video-title', images: 2, start: 0, imagesOverride: [{ video: 'https://youtu.be/6pxRHBw-k8M', title: 'Clip' }, { image: 'b.jpg' }], actions: ['next', 'prev'] },
  ];
  return scenarios.map((s) => {
    timers.reset();
    installWindow(1200, 800);
    const elRef = makeElRef();
    const l = new mod.__Lightbox(cdRef, sanitizer, elRef, globalThis.document);
    const emitted = [];
    l.nextImage.subscribe((v) => emitted.push(v));
    l.prevImage.subscribe((v) => emitted.push(v));
    for (const [k, v] of Object.entries(s.inputs ?? {})) l[k] = v;
    l.images = s.imagesOverride ?? IMG(s.images);
    l.imageIndex = s.start;
    l.show = true;
    timers.flush();
    const state = () => ({
      index: l.currentImageIndex,
      marginLeft: l.marginLeft,
      prevDisable: l.lightboxPrevDisable,
      nextDisable: l.lightboxNextDisable,
      title: l.title,
      total: l.totalImages,
      showLoading: l.showLoading,
    });
    const steps = [{ action: 'open', settled: state(), bodyOverflow: elRef.nativeElement.ownerDocument.body.style.overflow }];
    for (const action of s.actions) {
      l[action === 'next' ? 'nextImageLightbox' : 'prevImageLightbox']();
      const animating = state();
      timers.flush();
      steps.push({ action, animating, settled: state(), emitted: emitted.splice(0) });
    }
    return { scenario: { ...s, imagesOverride: undefined }, steps };
  });
}

/** NgImageSliderService string helpers (public API of the originals). */
function recordService(mod) {
  const service = new mod.NgImageSliderService();
  const isBase64 = ['', 'abcd', 'abc', 'aGVsbG8=', 'aGVsbG8', 'QUJDRA==', 'QUJD', 'not base64!', 'data:image/png;base64,iVBOR', 'a+b/c==='];
  const extensions = [
    'data:image/png;base64,xx', 'data:image/jpeg;base64,xx', 'data:image/svg+xml;base64,xx', 'data:video/mp4;base64,xx',
    'assets/a.jpg', 'https://example.com/a.png', 'short', '',
  ];
  return {
    isBase64: isBase64.map((input) => ({ input, output: service.isBase64(input) })),
    base64FileExtension: extensions.map((input) => ({ input, output: service.base64FileExtension(input) })),
  };
}

/** What the slider's close()/imageOnClick() do (outputs + lightbox flag). */
function recordClicks(mod) {
  const out = [];
  for (const imagePopup of [true, false]) {
    installWindow(1200, 800);
    const c = initSlider(mod, { images: IMG(4), inputs: { imagePopup } });
    const clicks = capture(c.imageClick);
    const closes = capture(c.lightboxClose);
    c.imageOnClick(2);
    const afterClick = { lightboxOpen: c.ligthboxShow, activeIndex: c.activeImageIndex, imageClick: [...clicks] };
    c.close();
    out.push({ input: { imagePopup, clicked: 2 }, afterClick, afterClose: { lightboxOpen: c.ligthboxShow, lightboxClose: closes.length } });
  }
  return out;
}

// ---------------------------------------------------------------- main

timers.install();
installWindow();
installDocument();
mkdirSync(outDir, { recursive: true });

for (const version of VERSIONS) {
  const mod = await load(version);
  const fixture = {
    $comment: `Recorded from ${version.label} by tools/parity/record.mjs. Do not edit by hand.`,
    source: version.label,
    media: recordMedia(mod),
    inputs: recordInputs(mod),
    ordering: recordOrdering(mod),
    layout: recordLayout(mod),
    navigation: recordNavigation(mod),
    resize: recordResize(mod),
    swipe: recordSwipe(mod),
    keyboard: recordKeyboard(mod),
    lightbox: recordLightbox(mod),
    clicks: recordClicks(mod),
    service: recordService(mod),
  };
  const file = join(outDir, `${version.id}.json`);
  writeFileSync(file, JSON.stringify(fixture, null, 1) + '\n');
  console.log(`wrote ${file}`);
}
