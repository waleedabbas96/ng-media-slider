import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  ElementRef,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { resolveAltTitle } from '../core/alt-text';
import { lightboxKeyAction } from '../core/keyboard';
import { lightboxArrowState, lightboxStep } from '../core/lightbox-state';
import { classifySwipe, PointerSample } from '../core/swipe';
import { lightboxSource } from '../core/tile-source';
import { SliderMediaComponent } from '../media/slider-media.component';
import { LightboxArrowEvent, SliderItem, TextDirection } from '../models';

/**
 * Full-screen viewer opened from `<ng-image-slider>`. Internal: consumers use the
 * slider's `imagePopup`, `showLightbox()` and `close()`.
 *
 * A native modal `<dialog>`: keeps focus inside, makes the page behind it inert,
 * and returns focus to where it was when closed. Class names match the originals.
 */
@Component({
  selector: 'nms-lightbox',
  templateUrl: './slider-lightbox.component.html',
  styleUrl: './slider-lightbox.component.scss',
  // Global styles, like the original, so consumer overrides on these class names apply.
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SliderMediaComponent],
})
export class SliderLightboxComponent {
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  readonly items = input.required<readonly SliderItem[]>();
  /** Index to open at. */
  readonly startIndex = input(0);
  readonly infinite = input(false);
  /** Seconds per slide animation. */
  readonly animationSpeed = input(1);
  readonly arrowKeyMove = input(true);
  readonly videoAutoPlay = input(false);
  readonly showVideoControls = input(true);
  readonly direction = input<TextDirection>('ltr');
  readonly paginationShow = input(false);
  readonly fallbackImage = input<string | null>(null);
  readonly altFallbackToTitle = input(true);
  readonly reducedMotion = input(false);
  readonly closeLabel = input('Close');
  readonly prevLabel = input('Previous');
  readonly nextLabel = input('Next');

  /** User asked to close (button, Escape, backdrop). */
  readonly closed = output<void>();
  /** `'lightbox next'` / `'lightbox previous'` when the image changes. */
  readonly arrowClick = output<LightboxArrowEvent>();

  protected readonly index = linkedSignal(() => {
    const total = this.items().length;
    return total ? Math.min(Math.max(0, this.startIndex()), total - 1) : 0;
  });
  /** True while sliding: enables the transition and locks the arrows (as in the originals). */
  protected readonly animating = signal(false);
  /** Indexes whose media finished loading; drives the spinner (plan D6). */
  private readonly loaded = signal<ReadonlySet<number>>(new Set());

  protected readonly total = computed(() => this.items().length);
  protected readonly arrows = computed(() =>
    this.animating() ? { prevDisable: true, nextDisable: true } : lightboxArrowState(this.index(), this.total(), this.infinite()),
  );
  protected readonly transition = computed(() =>
    this.animating() && !this.reducedMotion() ? `transform ${this.animationSpeed()}s ease-in-out` : 'none',
  );

  protected readonly slides = computed(() => {
    const fallback = this.altFallbackToTitle();
    return this.items().map((item) => ({
      src: lightboxSource(item) || item.thumbImage || '',
      isVideo: !!item.video,
      ...resolveAltTitle(item, fallback),
    }));
  });
  protected readonly caption = computed(() => this.items()[this.index()]?.title ?? '');
  protected readonly showSpinner = computed(() => !this.loaded().has(this.index()));

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private animationTimer: ReturnType<typeof setTimeout> | undefined;
  private pointerStart: PointerSample | null = null;

  constructor() {
    const previousFocus = this.document.activeElement as HTMLElement | null;
    const body = this.document.body;
    const previousOverflow = body.style.overflow;
    body.style.overflow = 'hidden';

    afterNextRender(() => {
      const dialog = this.dialog().nativeElement;
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    });

    this.destroyRef.onDestroy(() => {
      clearTimeout(this.animationTimer);
      const dialog = this.dialog().nativeElement;
      if (dialog.open && typeof dialog.close === 'function') dialog.close();
      body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    });
  }

  /** Should media for this slide exist? Only the current slide and its neighbours. */
  protected isNear(i: number): boolean {
    const total = this.total();
    const distance = Math.abs(i - this.index());
    return distance <= 1 || (this.infinite() && total > 2 && distance === total - 1);
  }

  protected markLoaded(i: number): void {
    this.loaded.update((set) => new Set(set).add(i));
  }

  next(): void {
    this.move('next');
  }

  prev(): void {
    this.move('prev');
  }

  close(): void {
    this.closed.emit();
  }

  private move(direction: 'next' | 'prev'): void {
    const arrows = this.arrows();
    if (direction === 'next' ? arrows.nextDisable : arrows.prevDisable) {
      return;
    }
    const from = this.index();
    const step = lightboxStep(from, this.total(), direction, this.infinite());
    if (!step.emit) {
      return;
    }
    // Wrapping around in infinite mode jumps instead of sliding across every image.
    const wrapped = direction === 'next' ? step.index < from : step.index > from;
    this.animating.set(!wrapped);
    this.index.set(step.index);
    this.arrowClick.emit(step.emit);

    clearTimeout(this.animationTimer);
    if (!wrapped) {
      this.animationTimer = setTimeout(
        () => this.animating.set(false),
        this.reducedMotion() ? 0 : this.animationSpeed() * 1000,
      );
    }
  }

  // ------------------------------------------------------- event handlers

  protected onKeydown(event: KeyboardEvent): void {
    const action = lightboxKeyAction(event.key ?? '', { arrowKeyMove: this.arrowKeyMove() });
    if (!action) {
      return;
    }
    event.preventDefault();
    // Keep the key away from the slider underneath (and from the page).
    event.stopPropagation();
    if (action === 'close') this.close();
    else this.move(action);
  }

  /** Escape on a modal dialog fires `cancel`; close through our own path so it emits once. */
  protected onCancel(event: Event): void {
    event.preventDefault();
    this.close();
  }

  protected onPointerDown(event: PointerEvent): void {
    this.pointerStart = { x: event.clientX, y: event.clientY, t: event.timeStamp };
  }

  protected onPointerUp(event: PointerEvent): void {
    const start = this.pointerStart;
    this.pointerStart = null;
    if (!start) return;
    const action = classifySwipe(start, { x: event.clientX, y: event.clientY, t: event.timeStamp });
    if (action) this.move(action);
  }

  protected onPointerCancel(): void {
    this.pointerStart = null;
  }

  /** Clicking the dark area around an image closes the lightbox, except on video slides. */
  protected onBackdropClick(isVideo: boolean): void {
    if (!isVideo) this.close();
  }
}
