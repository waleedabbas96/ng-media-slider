// Apps style the originals through global class names, so every class used in the original
// templates must still appear. The list below is every class in the templates of both
// ng-image-slider@10 and ng-image-slider-v16 (they are identical; see reference/).
import { TestBed } from '@angular/core/testing';
import { NgImageSliderComponent } from '../slider/image-slider.component';

const ORIGINAL_CLASSES = [
  'caption', 'close', 'close-outside', 'custom-image-main', 'disable', 'hide', 'icons', 'image',
  'image-popup', 'img-div', 'invalid-msg', 'lightbox-div', 'lightbox-image', 'lightbox-image-main',
  'lightbox-wrapper', 'main', 'main-inner', 'mnml-spinner', 'next', 'next-icon', 'ng-fullimage-loading',
  'ng-image-fullscreen-view', 'ng-image-slider', 'ng-image-slider-container', 'ng-image-slider-error',
  'ng-image-slider-loader', 'ng-main-pagination', 'popup-pagination', 'pre-loader', 'prev', 'prev-icon',
  'ratio', 'selected-image', 'show', 'video', 'with-ng-main-pagination', 'youtube', 'youtube-icon',
];

class FakeResizeObserver {
  constructor(private readonly callback: ResizeObserverCallback) {}
  observe() {
    this.callback([{ contentRect: { width: 1000 } } as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
  disconnect() {
    /* nothing to release */
  }
}

function classesIn(root: Element): Set<string> {
  const found = new Set<string>();
  root.querySelectorAll('*').forEach((el) => el.classList.forEach((c) => found.add(c)));
  return found;
}

describe('CSS class names (compatibility with consumer stylesheets)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('uses every class from the original templates', () => {
    const found = new Set<string>();
    const collect = (root: Element) => classesIn(root).forEach((c) => found.add(c));

    // Empty slider: loader.
    const empty = TestBed.createComponent(NgImageSliderComponent);
    empty.componentRef.setInput('images', []);
    empty.autoDetectChanges();
    TestBed.tick();
    collect(empty.nativeElement);

    // Slider with every kind of item, then the lightbox in its different states.
    const fixture = TestBed.createComponent(NgImageSliderComponent);
    fixture.componentRef.setInput('images', [
      { image: 'a.jpg', thumbImage: 'a-t.jpg', title: 'Titled' },
      { video: 'https://youtu.be/6pxRHBw-k8M' },
      { video: 'clip.mp4' },
      { title: 'Nothing to show' },
    ]);
    fixture.componentRef.setInput('paginationShow', true);
    fixture.componentRef.setInput('manageImageRatio', true);
    fixture.componentRef.setInput('defaultActiveImage', 0);
    fixture.autoDetectChanges();
    TestBed.tick();
    TestBed.tick();
    const el: HTMLElement = fixture.nativeElement;
    collect(el);

    fixture.componentInstance.showLightbox();
    TestBed.tick();
    collect(el); // first image still loading: spinner, ng-fullimage-loading, caption.show

    for (let i = 0; i < 3; i++) {
      (el.querySelector('.lightbox-div .next') as HTMLElement).click();
      vi.advanceTimersByTime(1000);
      TestBed.tick();
      collect(el); // YouTube, MP4, then the empty item: invalid-msg, caption.hide
    }

    const missing = ORIGINAL_CLASSES.filter((c) => !found.has(c));
    expect(missing).toEqual([]);
  });
});
