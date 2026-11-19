import {
  afterNextRender,
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DoCheck,
  effect,
  ElementRef,
  inject,
  input,
  NgZone,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
  ViewEncapsulation,
  DOCUMENT,
} from '@angular/core';
import { resolveAltTitle } from '../core/alt-text';
import { sliderKeyAction } from '../core/keyboard';
import { detectMedia } from '../core/media-detect';
import {
  normalizeAnimationSpeed,
  normalizeAutoSlide,
  normalizeDefaultActiveImage,
  normalizeDirection,
  normalizeFallbackImage,
  normalizeImageSize,
  normalizeOrderType,
  normalizeShowArrow,
  normalizeSlideImage,
} from '../core/normalize-inputs';
import { hasOrderKey, orderItems } from '../core/ordering';
import { classifySwipe, PointerSample } from '../core/swipe';
import { isVideoItem, tileSource } from '../core/tile-source';
import {
  arrowClickPayload,
  arrowState,
  finiteNext,
  finitePositionForIndex,
  finitePrev,
  infiniteAnimationTarget,
  infiniteOrder,
  infiniteRestPosition,
  infiniteStep,
  measureTrack,
  TrackMetrics,
  visibleIndex,
} from '../core/track-engine';
import { SliderLightboxComponent } from '../lightbox/slider-lightbox.component';
import {
  ArrowClickEvent,
  AutoSlideInput,
  FallbackImage,
  ImageSize,
  LightboxArrowEvent,
  OrderType,
  SliderItem,
  TextDirection,
} from '../models';

/** Accessible name of a tile; the visible caption is hidden from screen readers, so include it here. */
function tileLabel(index: number, total: number, { alt, title }: { alt: string; title: string }): string {
  const parts = [alt, title && title !== alt ? title : ''].filter(Boolean);
  return `${index + 1} of ${total}${parts.length ? ': ' + parts.join(', ') : ''}`;
}

/** One rendered tile. In infinite mode an item can appear twice (the leading copies). */
interface Tile {
  key: string;
  /** Index in the ordered list; emitted by `imageClick`. */
  index: number;
  src: string;
  kind: 'image' | 'video';
  isVideo: boolean;
  alt: string;
  /** `title` attribute (falls back to `alt` when `altFallbackToTitle`). */
  title: string;
  /** Visible caption: the item's own `title` only, as in the original packages (never the alt text). */
  caption: string;
  /** Fully inside the visible area, so it can take keyboard focus. */
  inView: boolean;
  /** Accessible name: position, alt text, and the caption when it says something else. */
  label: string;
}

/**
 * `<ng-image-slider>`: image and video slider.
 *
 * Inputs, outputs, public methods and CSS class names match `ng-image-slider` /
 * `ng-image-slider-v16`. Behaviour follows the parity recordings in
 * `src/parity-fixtures`; intentional differences are listed there (DEV-xx).
 *
 * Works with and without zone.js, and with server-side rendering: the DOM is
 * only measured in the browser, after the first render.
 */
@Component({
  selector: 'ng-image-slider',
  templateUrl: './image-slider.component.html',
  styleUrl: './image-slider.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  imports: [SliderLightboxComponent],
  host: {
    '(keydown)': 'onHostKeydown($event)',
    '(document:keyup)': 'onDocumentKeyup($event)',
    '(mouseenter)': 'hovered.set(true)',
    '(mouseleave)': 'hovered.set(false)',
    '(focusin)': 'onFocusIn($event)',
    '(focusout)': 'onFocusOut($event)',
  },
})
export class NgImageSliderComponent implements DoCheck {
  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  // ------------------------------------------------------------------ inputs

  /** Slides to show. Never modified; in-place `push`/`splice` is detected too. */
  readonly images = input<readonly SliderItem[], readonly SliderItem[] | null | undefined>([], {
    transform: (v) => v ?? [],
  });
  /** Tile size: `{ width, height, space }`; px numbers, `'Npx'` or `'N%'`. */
  readonly imageSize = input(normalizeImageSize(undefined), { transform: (v: ImageSize | null | undefined) => normalizeImageSize(v) });
  /** Loop around instead of stopping at the ends. */
  readonly infinite = input(false, { transform: booleanAttribute });
  /** Open the lightbox when a tile is clicked. */
  readonly imagePopup = input(true, { transform: booleanAttribute });
  /** Slide animation duration in seconds, 0.1–5. */
  readonly animationSpeed = input(1, { transform: (v: number | null | undefined) => normalizeAnimationSpeed(v) });
  /** Tiles moved per arrow press. */
  readonly slideImage = input(1, { transform: (v: number | null | undefined) => normalizeSlideImage(v) });
  /** Seconds between automatic slides, `true`, or `{ interval, stopOnHover }`. Only works with `infinite`. */
  readonly autoSlide = input(normalizeAutoSlide(undefined), {
    transform: (v: AutoSlideInput | null | undefined) => normalizeAutoSlide(v),
  });
  /** Show the previous/next arrows. */
  readonly showArrow = input(true, { transform: (v: boolean | null | undefined) => normalizeShowArrow(v) });
  /** Move with ←/→ keys. */
  readonly arrowKeyMove = input(true, { transform: booleanAttribute });
  /**
   * Listen for ←/→ on the whole page, like the original packages. By default keys
   * only work while focus is inside this slider, so several sliders don't all move.
   */
  readonly globalArrowKeys = input(false, { transform: booleanAttribute });
  /** Text direction of captions. */
  readonly direction = input<TextDirection, string | null | undefined>('ltr', { transform: normalizeDirection });
  /** Sort by each item's `order`. */
  readonly orderType = input<OrderType, string | null | undefined>('ASC', { transform: normalizeOrderType });
  /** Alias of `orderType`; the name both original READMEs documented. Wins when set. */
  readonly slideOrderType = input<OrderType | null, string | null | undefined>(null, {
    transform: (v) => (v == null ? null : normalizeOrderType(v)),
  });
  /** Show "N of M" under the slider. */
  readonly paginationShow = input(false, { transform: booleanAttribute });
  /** Keep the image aspect ratio inside the tile instead of stretching it. */
  readonly manageImageRatio = input(false, { transform: booleanAttribute });
  /** Index of the tile marked as selected on load. */
  readonly defaultActiveImage = input(-1, { transform: (v: number | null | undefined) => normalizeDefaultActiveImage(v) });
  /** Add `loading="lazy"` to tile images. */
  readonly lazyLoading = input(false, { transform: booleanAttribute });
  /** Images to show when a tile (`thumbImage`) or lightbox (`image`) image fails to load. */
  readonly fallbackImage = input(normalizeFallbackImage(undefined), {
    transform: (v: FallbackImage | null | undefined) => normalizeFallbackImage(v),
  });
  /** Start MP4 / YouTube playback when a video slide is shown in the lightbox. */
  readonly videoAutoPlay = input(false, { transform: booleanAttribute });
  /** Show player controls on lightbox videos. */
  readonly showVideoControls = input(true, { transform: booleanAttribute });
  /** Use `title` as `alt` (and the reverse) when one is missing. */
  readonly altFallbackToTitle = input(true, { transform: booleanAttribute });
  /**
   * Accessible name of the slider. When set, the slider is a `region` landmark; without it,
   * it is a `group` named "Image slider", so several unnamed sliders don't create
   * indistinguishable landmarks.
   */
  readonly ariaLabel = input<string | null | undefined>(null);
  /** Accessible name of the previous arrow. */
  readonly prevLabel = input('Previous');
  /** Accessible name of the next arrow. */
  readonly nextLabel = input('Next');
  /** Accessible name of the lightbox close button. */
  readonly closeLabel = input('Close');

  // ----------------------------------------------------------------- outputs

  /** Index of the clicked tile in the (ordered) list. */
  readonly imageClick = output<number>();
  /** After a slide animation ends: `{ action, prevDisable?, nextDisable? }`. */
  readonly arrowClick = output<ArrowClickEvent>();
  /** `'lightbox next'` / `'lightbox previous'` when the lightbox image changes. */
  readonly lightboxArrowClick = output<LightboxArrowEvent>();
  /** When the lightbox closes (also emitted by `close()`, as in the originals). */
  readonly lightboxClose = output<void>();

  // ------------------------------------------------------------------- state

  /** Hover state, for `autoSlide.stopOnHover`. */
  protected readonly hovered = signal(false);
  /** Focus inside the slider pauses autoplay (WCAG 2.2.2). */
  protected readonly focused = signal(false);
  private readonly pageHidden = signal(false);
  /** Set after the first render in a browser; autoplay never runs during server rendering. */
  private readonly inBrowser = signal(false);
  private readonly zone = inject(NgZone);
  private readonly containerWidth = signal(0);
  private readonly viewportHeight = signal<number | null>(null);
  protected readonly reducedMotion = signal(false);
  /** The lightbox is open. */
  protected readonly lightboxOpen = signal(false);
  /** Index the lightbox opens at. */
  protected readonly lightboxIndex = signal(0);
  /** Bumped when `images` is changed in place (detected in ngDoCheck). */
  private readonly imagesVersion = signal(0);
  private imagesSnapshot: readonly SliderItem[] = [];
  private imagesSource: readonly SliderItem[] | null = null;

  /** True while a slide animation runs: enables the CSS transition and locks the arrows. */
  protected readonly animating = signal(false);
  private animationTimer: ReturnType<typeof setTimeout> | undefined;
  private suppressNextClick = false;
  private pointerStart: PointerSample | null = null;

  private readonly mainEl = viewChild<ElementRef<HTMLElement>>('sliderMain');

  /** Items in display order. */
  protected readonly items = computed(() => {
    this.imagesVersion();
    const images = this.images();
    const type = this.slideOrderType() ?? this.orderType();
    return hasOrderKey(images) ? orderItems(images, type) : [...images];
  });
  protected readonly count = computed(() => this.items().length);

  /** Index of the selected tile (`selected-image` class). */
  protected readonly activeIndex = linkedSignal(() => this.defaultActiveImage());

  /** Infinite mode: index of the first visible item. Kept in range when items change. */
  private readonly first = linkedSignal<{ count: number }, number>({
    source: () => ({ count: this.count() }),
    computation: (src, previous) => (previous && src.count ? previous.value % src.count : 0),
  });

  private readonly isInfinite = computed(() => this.infinite() && this.count() > 0);
  private readonly renderedCount = computed(() => this.count() + (this.isInfinite() ? this.slideImage() : 0));

  protected readonly metrics = computed<TrackMetrics>(() =>
    measureTrack(this.imageSize(), this.renderedCount(), this.containerWidth(), this.viewportHeight()),
  );

  /**
   * Track position (px, ≤ 0). Recomputed when the layout changes: finite mode keeps
   * the first visible tile (ng-image-slider@10 formula), infinite mode returns to rest.
   */
  protected readonly position = linkedSignal<{ metrics: TrackMetrics; infinite: boolean; slideBy: number }, number>({
    source: () => ({ metrics: this.metrics(), infinite: this.isInfinite(), slideBy: this.slideImage() }),
    computation: (src, previous) => {
      if (src.infinite) {
        return infiniteRestPosition(src.metrics, src.slideBy);
      }
      if (!previous || previous.source.infinite) {
        return 0;
      }
      return finitePositionForIndex(visibleIndex(previous.value, previous.source.metrics), src.metrics);
    },
  });

  /** Arrow disabled flags: both locked while animating. */
  protected readonly arrows = computed(() =>
    this.animating() ? { prevDisable: true, nextDisable: true } : arrowState(this.position(), this.metrics(), this.isInfinite()),
  );

  /** First visible item, for pagination ("N of M"). */
  protected readonly visible = computed(() =>
    this.isInfinite() ? this.first() : visibleIndex(this.position(), this.metrics()),
  );

  protected readonly transition = computed(() =>
    this.animating() && !this.reducedMotion() ? `transform ${this.animationSpeed()}s ease-in-out` : 'none',
  );

  protected readonly tiles = computed<Tile[]>(() => {
    const items = this.items();
    const fallback = this.altFallbackToTitle();
    const order = this.isInfinite() ? infiniteOrder(items.length, this.slideImage(), this.first()) : items.map((_, i) => i);
    const { step, containerWidth } = this.metrics();
    const position = this.position();
    const seen = new Map<number, number>();
    return order.map((index, slot) => {
      const item = items[index];
      const copy = seen.get(index) ?? 0;
      seen.set(index, copy + 1);
      // YouTube URLs become their thumbnail; MP4/WebM/Ogg render as <video>.
      const media = detectMedia(tileSource(item), { context: 'tile', autoplay: false, controls: false });
      const left = slot * step + position;
      return {
        key: `${index}-${copy}`,
        index,
        src: media.src,
        kind: media.kind === 'video' ? 'video' : 'image',
        isVideo: isVideoItem(item),
        ...resolveAltTitle(item, fallback),
        caption: item.title?.trim() ?? '',
        inView: containerWidth > 0 && left >= -1 && left + step <= containerWidth + 1,
        label: tileLabel(index, items.length, resolveAltTitle(item, fallback)),
      };
    });
  });

  /** Autoplay runs only in infinite mode, and pauses on hover/focus or while the page is hidden. */
  protected readonly autoplayActive = computed(() => {
    const { intervalMs, stopOnHover } = this.autoSlide();
    return (
      this.inBrowser() &&
      this.isInfinite() &&
      intervalMs > 0 &&
      !(stopOnHover && this.hovered()) &&
      !this.focused() &&
      !this.pageHidden() &&
      !this.lightboxOpen()
    );
  });

  constructor() {
    afterNextRender(() => this.connectBrowser());

    effect((onCleanup) => {
      if (!this.autoplayActive()) {
        return;
      }
      // Outside the Angular zone, so a running autoplay doesn't keep zone.js apps from ever
      // becoming stable (hydration, isStable, service worker registration). The signal
      // updates in next() still schedule change detection.
      const ms = untracked(() => this.autoSlide().intervalMs);
      const id = this.zone.runOutsideAngular(() => setInterval(() => this.next(), ms));
      onCleanup(() => clearInterval(id));
    });

    this.destroyRef.onDestroy(() => clearTimeout(this.animationTimer));
  }

  ngDoCheck(): void {
    // The originals picked up `images.push(...)`; signal inputs only see new arrays.
    // A new array already reaches us through the input, so only an in-place change of
    // the same array (push/splice/replace an item) needs a version bump.
    const images = this.images();
    const snapshot = this.imagesSnapshot;
    const sameArray = images === this.imagesSource;
    if (sameArray && images.length === snapshot.length && images.every((item, i) => item === snapshot[i])) {
      return;
    }
    this.imagesSource = images;
    this.imagesSnapshot = [...images];
    if (sameArray) {
      this.imagesVersion.update((v) => v + 1);
    }
  }

  // ------------------------------------------------- legacy read-only state
  // Public fields of the original component that apps read through @ViewChild,
  // typically to build custom navigation (`[disabled]="nav.sliderPrevDisable"`).
  // Read-only here; they update with the slider and can be used in templates.

  /** The previous arrow is disabled (at the start, or while sliding). */
  get sliderPrevDisable(): boolean {
    return this.arrows().prevDisable;
  }

  /** The next arrow is disabled (at the end, or while sliding). */
  get sliderNextDisable(): boolean {
    return this.arrows().nextDisable;
  }

  /** Index of the first visible tile. (The original's spelling.) */
  get visiableImageIndex(): number {
    return this.visible();
  }

  /** Number of slides. */
  get totalImages(): number {
    return this.count();
  }

  /** Index of the selected tile, or -1. */
  get activeImageIndex(): number {
    return this.activeIndex();
  }

  /** The lightbox is open. (The original's spelling.) */
  get ligthboxShow(): boolean {
    return this.lightboxOpen();
  }

  // ---------------------------------------------------------- public methods

  /** Moves to the next tile(s), as the next arrow does. */
  next(): void {
    this.move('next');
  }

  /** Moves to the previous tile(s), as the previous arrow does. */
  prev(): void {
    this.move('prev');
  }

  /** Handles a tile click: selects it, opens the lightbox (if `imagePopup`) and emits `imageClick`. */
  imageOnClick(index: number): void {
    if (this.suppressNextClick) {
      this.suppressNextClick = false;
      return;
    }
    this.activeIndex.set(index);
    if (this.imagePopup()) {
      this.showLightbox();
    }
    this.imageClick.emit(index);
  }

  /** Opens the lightbox at the selected tile (or the first one). */
  showLightbox(): void {
    if (!this.count()) {
      return;
    }
    this.lightboxIndex.set(Math.min(Math.max(0, this.activeIndex()), this.count() - 1));
    this.lightboxOpen.set(true);
  }

  /** Closes the lightbox and emits `lightboxClose` (even if it was not open, as in the originals). */
  close(): void {
    this.lightboxOpen.set(false);
    this.lightboxClose.emit();
  }

  /** The lightbox asked to close (button, Escape or backdrop): emit once. */
  protected onLightboxClosed(): void {
    if (this.lightboxOpen()) {
      this.close();
    }
  }

  // ------------------------------------------------------------- movement

  private move(direction: 'next' | 'prev'): void {
    const arrows = this.arrows();
    if (direction === 'next' ? arrows.nextDisable : arrows.prevDisable) {
      return;
    }
    const metrics = this.metrics();
    const slideBy = this.slideImage();
    const infinite = this.isInfinite();

    this.animating.set(true);
    if (infinite) {
      this.position.set(infiniteAnimationTarget(metrics, slideBy, direction));
    } else {
      const from = this.position();
      this.position.set(direction === 'next' ? finiteNext(from, metrics, slideBy) : finitePrev(from, metrics, slideBy));
    }

    clearTimeout(this.animationTimer);
    this.animationTimer = setTimeout(() => {
      if (infinite) {
        // Snap back to rest with the items rotated: no transition, so it looks continuous.
        this.first.set(infiniteStep(this.count(), slideBy, this.first(), direction));
        this.position.set(infiniteRestPosition(this.metrics(), slideBy));
      }
      this.animating.set(false);
      this.arrowClick.emit(arrowClickPayload(direction, this.arrows(), infinite));
    }, this.reducedMotion() ? 0 : this.animationSpeed() * 1000);
  }

  // ------------------------------------------------------- event handlers

  protected onHostKeydown(event: KeyboardEvent): void {
    // While the lightbox is open it handles its own keys.
    if (this.globalArrowKeys() || this.lightboxOpen()) {
      return;
    }
    this.handleKey(event);
  }

  protected onDocumentKeyup(event: KeyboardEvent): void {
    if (this.globalArrowKeys() && !this.lightboxOpen()) {
      this.handleKey(event);
    }
  }

  private handleKey(event: KeyboardEvent): void {
    const action = sliderKeyAction(event.key ?? '', { arrowKeyMove: this.arrowKeyMove(), lightboxOpen: false });
    if (action === 'next' || action === 'prev') {
      event.preventDefault?.();
      this.move(action);
    }
  }

  /** Keyboard focus pauses autoplay; focus from a mouse click doesn't (hover covers that). */
  protected onFocusIn(event: FocusEvent): void {
    const target = event.target as Element | null;
    let keyboard = true;
    try {
      keyboard = !!target?.matches(':focus-visible');
    } catch {
      // Older engines without :focus-visible: treat all focus as keyboard focus.
    }
    this.focused.set(keyboard);
  }

  protected onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (!next || !this.host.nativeElement.contains(next)) {
      this.focused.set(false);
    }
  }

  protected onPointerDown(event: PointerEvent): void {
    if (event.button !== 0 && event.pointerType === 'mouse') {
      return;
    }
    this.pointerStart = { x: event.clientX, y: event.clientY, t: event.timeStamp };
  }

  protected onPointerUp(event: PointerEvent): void {
    const start = this.pointerStart;
    this.pointerStart = null;
    if (!start) {
      return;
    }
    const action = classifySwipe(start, { x: event.clientX, y: event.clientY, t: event.timeStamp });
    if (action) {
      // A mouse drag ends with a click on the tile; don't treat it as a click.
      this.suppressNextClick = event.pointerType === 'mouse';
      this.move(action);
    }
  }

  protected onPointerCancel(): void {
    this.pointerStart = null;
  }

  protected onTileKeydown(event: KeyboardEvent, index: number): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.imageOnClick(index);
    }
  }

  protected onImageError(event: Event): void {
    const img = event.target as HTMLImageElement;
    const fallback = this.fallbackImage().thumbImage;
    // Swap once; if the fallback fails too, leave it.
    if (fallback && img.dataset['nmsFallback'] !== '1') {
      img.dataset['nmsFallback'] = '1';
      img.src = fallback;
    }
  }

  /** Focusing an off-screen tile would scroll the clipped container; undo that. */
  protected onMainScroll(event: Event): void {
    (event.target as HTMLElement).scrollLeft = 0;
  }

  // ------------------------------------------------------------- browser

  private connectBrowser(): void {
    this.inBrowser.set(true);
    const win = this.document.defaultView;
    const main = this.mainEl()?.nativeElement;
    if (!win || !main) {
      return;
    }

    this.viewportHeight.set(win.innerHeight);
    this.containerWidth.set(main.clientWidth);

    const onResize = () => this.viewportHeight.set(win.innerHeight);
    win.addEventListener('resize', onResize);
    this.destroyRef.onDestroy(() => win.removeEventListener('resize', onResize));

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver((entries) => {
        const width = entries[entries.length - 1]?.contentRect.width;
        if (width !== undefined) this.containerWidth.set(width);
      });
      observer.observe(main);
      this.destroyRef.onDestroy(() => observer.disconnect());
    } else {
      const onWidth = () => this.containerWidth.set(main.clientWidth);
      win.addEventListener('resize', onWidth);
      this.destroyRef.onDestroy(() => win.removeEventListener('resize', onWidth));
    }

    const onVisibility = () => this.pageHidden.set(this.document.visibilityState === 'hidden');
    this.document.addEventListener('visibilitychange', onVisibility);
    this.destroyRef.onDestroy(() => this.document.removeEventListener('visibilitychange', onVisibility));

    const motion = win.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (motion) {
      this.reducedMotion.set(motion.matches);
      const onMotion = (e: MediaQueryListEvent) => this.reducedMotion.set(e.matches);
      motion.addEventListener?.('change', onMotion);
      this.destroyRef.onDestroy(() => motion.removeEventListener?.('change', onMotion));
    }
  }
}
