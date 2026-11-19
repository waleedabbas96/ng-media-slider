import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { v10 } from '../../parity-fixtures/fixtures';
import { ArrowClickEvent, SliderItem } from '../models';
import { NgImageSliderComponent } from './image-slider.component';

// ------------------------------------------------------------------ test doubles

/** Reports a configurable container width as soon as an element is observed. */
class FakeResizeObserver {
  static width = 1000;
  static instances: FakeResizeObserver[] = [];
  private target: Element | null = null;
  constructor(private readonly callback: ResizeObserverCallback) {
    FakeResizeObserver.instances.push(this);
  }
  observe(target: Element) {
    this.target = target;
    this.emit(FakeResizeObserver.width);
  }
  disconnect() {
    this.target = null;
  }
  unobserve() {
    this.target = null;
  }
  emit(width: number) {
    if (this.target) {
      this.callback([{ contentRect: { width } } as ResizeObserverEntry], this as unknown as ResizeObserver);
    }
  }
}

const items = (n: number): SliderItem[] =>
  Array.from({ length: n }, (_, i) => ({ thumbImage: `t${i}.jpg`, image: `i${i}.jpg`, title: `Item ${i}` }));

interface Setup {
  fixture: ComponentFixture<NgImageSliderComponent>;
  el: HTMLElement;
  slider: NgImageSliderComponent;
  arrowClicks: ArrowClickEvent[];
  imageClicks: number[];
  /** Advances fake time and runs change detection. */
  tick: (ms?: number) => void;
}

function setup(inputs: Record<string, unknown>, width = 1000): Setup {
  FakeResizeObserver.width = width;
  const fixture = TestBed.createComponent(NgImageSliderComponent);
  for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
  const arrowClicks: ArrowClickEvent[] = [];
  const imageClicks: number[] = [];
  fixture.componentInstance.arrowClick.subscribe((e) => arrowClicks.push(e));
  fixture.componentInstance.imageClick.subscribe((i) => imageClicks.push(i));
  // Attach to ApplicationRef so render hooks (afterNextRender) run in zone.js mode too,
  // the same way they do in an app.
  fixture.autoDetectChanges();
  TestBed.tick();
  TestBed.tick(); // after afterNextRender measured the container
  const tick = (ms = 0) => {
    vi.advanceTimersByTime(ms);
    TestBed.tick();
  };
  return { fixture, el: fixture.nativeElement, slider: fixture.componentInstance, arrowClicks, imageClicks, tick };
}

const inner = (el: HTMLElement) => el.querySelector('.main-inner') as HTMLElement;
const translateX = (el: HTMLElement) => Number(/translate3d\((-?[\d.]+)px/.exec(inner(el).style.transform)?.[1]);
const arrow = (el: HTMLElement, which: 'prev' | 'next') => el.querySelector(`.${which}`) as HTMLButtonElement;
const isDisabled = (el: HTMLElement, which: 'prev' | 'next') => arrow(el, which).classList.contains('disable');
const captions = (el: HTMLElement) => [...el.querySelectorAll('.img-div .caption')].map((c) => c.textContent?.trim());

function pointer(target: Element, type: string, x: number, y: number, t: number, pointerType = 'touch') {
  const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 });
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  Object.defineProperty(event, 'timeStamp', { value: t });
  target.dispatchEvent(event);
}

beforeEach(() => {
  vi.useFakeTimers();
  FakeResizeObserver.instances = [];
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// ------------------------------------------------------------------------ tests

describe('NgImageSliderComponent: rendering', () => {
  it('lays out tiles like the original (8 tiles, 1000px container)', () => {
    const { el } = setup({ images: items(8) });
    const expected = v10.layout.find((l) => l.scenario.name === 'defaults')!.output;
    expect(el.querySelectorAll('.img-div').length).toBe(8);
    expect(inner(el).style.width).toBe(`${expected.trackWidth}px`);
    const tile = el.querySelector('.img-div') as HTMLElement;
    expect(tile.style.width).toBe(`${expected.tileWidth}px`);
    expect(tile.style.marginLeft).toBe(`${expected.space}px`);
    expect((el.querySelector('.main') as HTMLElement).style.height).toBe(`${expected.tileHeight}px`);
    expect(isDisabled(el, 'prev')).toBe(expected.prevDisable);
    expect(isDisabled(el, 'next')).toBe(expected.nextDisable);
  });

  it('hides the arrows for a single image or when showArrow is false', () => {
    expect(setup({ images: items(1) }).el.querySelector('.prev')).toBeNull();
    expect(setup({ images: items(5), showArrow: false }).el.querySelector('.next')).toBeNull();
  });

  it('shows the loader with no images', () => {
    expect(setup({ images: [] }).el.querySelector('.ng-image-slider-loader')).not.toBeNull();
    expect(setup({ images: null }).el.querySelector('.ng-image-slider-loader')).not.toBeNull();
  });

  it('shows "N of M" pagination', () => {
    const { el } = setup({ images: items(8), paginationShow: true });
    expect(el.querySelector('.ng-main-pagination')?.textContent?.trim()).toBe('1 of 8');
    expect(inner(el).classList).toContain('with-ng-main-pagination');
  });

  it('renders YouTube items as thumbnails and MP4 items as video', () => {
    const { el } = setup({ images: [{ video: 'https://youtu.be/6pxRHBw-k8M' }, { video: 'clip.mp4' }, { thumbImage: 'a.jpg' }] });
    const tiles = el.querySelectorAll('.img-div');
    expect(tiles[0].querySelector('img')?.getAttribute('src')).toBe('https://img.youtube.com/vi/6pxRHBw-k8M/0.jpg');
    expect(tiles[1].querySelector('video')?.getAttribute('src')).toBe('clip.mp4');
    expect(el.querySelectorAll('.youtube-icon').length).toBe(2);
  });

  it('applies manageImageRatio, lazyLoading, defaultActiveImage and direction', () => {
    const { el } = setup({ images: items(3), manageImageRatio: true, lazyLoading: true, defaultActiveImage: 1, direction: 'rtl' });
    const img = el.querySelector('img') as HTMLImageElement;
    expect(img.classList).toContain('ratio');
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(el.querySelectorAll('.img-div')[1].classList).toContain('selected-image');
    expect(el.querySelector('.caption')?.getAttribute('dir')).toBe('rtl');
  });

  it('captions only items with their own title, never the alt text (as in the originals)', () => {
    const { el } = setup({
      images: [
        { thumbImage: 'a.jpg', alt: 'property image' },
        { thumbImage: 'b.jpg', title: 'Sea view', alt: 'Terrace' },
      ],
    });
    const tiles = el.querySelectorAll('.img-div');
    expect(tiles[0].querySelector('.caption')).toBeNull();
    expect((tiles[0].querySelector('img') as HTMLImageElement).title).toBe('property image'); // attribute still falls back
    expect(tiles[1].querySelector('.caption')?.textContent?.trim()).toBe('Sea view');
  });

  it('uses title as alt by default, and not when altFallbackToTitle is false', () => {
    const images = [{ thumbImage: 'a.jpg', title: 'Sunset' }];
    expect((setup({ images }).el.querySelector('img') as HTMLImageElement).alt).toBe('Sunset');
    expect((setup({ images, altFallbackToTitle: false }).el.querySelector('img') as HTMLImageElement).alt).toBe('');
  });

  it('swaps in fallbackImage.thumbImage once when a tile image fails', () => {
    const { el } = setup({ images: items(1), fallbackImage: { thumbImage: 'fallback.jpg' } });
    const img = el.querySelector('img') as HTMLImageElement;
    img.dispatchEvent(new Event('error'));
    expect(img.getAttribute('src')).toBe('fallback.jpg');
    img.dispatchEvent(new Event('error'));
    expect(img.getAttribute('src')).toBe('fallback.jpg');
  });
});

describe('NgImageSliderComponent: movement (replays v10 recordings)', () => {
  for (const name of ['finite-basic', 'finite-slide-3', 'finite-slow', 'finite-no-overflow']) {
    it(name, () => {
      const rec = v10.navigation.find((n) => n.scenario.name === name)!;
      const { el, slider, arrowClicks, tick } = setup({ images: items(rec.scenario.images), ...rec.scenario.inputs }, rec.scenario.containerWidth);
      const speedMs = ((rec.scenario.inputs?.['animationSpeed'] as number) ?? 1) * 1000;

      for (const step of rec.steps.slice(1)) {
        slider[step.action as 'next' | 'prev']();
        tick();
        expect(translateX(el)).toBe(step.animating!.leftPos);
        expect([isDisabled(el, 'prev'), isDisabled(el, 'next')]).toEqual([step.animating!.prevDisable, step.animating!.nextDisable]);
        tick(speedMs);
        expect(translateX(el)).toBe(step.settled.leftPos);
        expect(inner(el).style.transition).toBe('none');
        expect([isDisabled(el, 'prev'), isDisabled(el, 'next')]).toEqual([step.settled.prevDisable, step.settled.nextDisable]);
        expect(arrowClicks.splice(0)).toEqual(step.arrowClick);
      }
    });
  }

  for (const name of ['infinite-basic', 'infinite-slide-2']) {
    it(name, () => {
      const rec = v10.navigation.find((n) => n.scenario.name === name)!;
      const { el, slider, arrowClicks, tick } = setup({ images: items(rec.scenario.images), ...rec.scenario.inputs }, rec.scenario.containerWidth);
      const order = (o: number[]) => o.map((i) => `Item ${i}`);

      expect(captions(el)).toEqual(order(rec.steps[0].settled.order));
      expect(translateX(el)).toBe(rec.steps[0].settled.leftPos);
      for (const step of rec.steps.slice(1)) {
        slider[step.action as 'next' | 'prev']();
        tick();
        expect(translateX(el)).toBe(step.animating!.leftPos);
        expect(inner(el).style.transition).toContain('transform 1s');
        tick(1000);
        expect(translateX(el)).toBe(step.settled.leftPos);
        expect(inner(el).style.transition).toBe('none');
        expect(captions(el)).toEqual(order(step.settled.order));
        expect(arrowClicks.splice(0)).toEqual(step.arrowClick);
      }
    });
  }

  it('ignores presses while animating', () => {
    const { el, slider, tick } = setup({ images: items(8) });
    slider.next();
    slider.next();
    tick(1000);
    expect(translateX(el)).toBe(-211);
  });

  it('clicking the arrow buttons moves the slider', () => {
    const { el, tick } = setup({ images: items(8) });
    arrow(el, 'next').click();
    tick(1000);
    expect(translateX(el)).toBe(-211);
    arrow(el, 'prev').click();
    tick(1000);
    expect(translateX(el)).toBe(0);
  });

  it('keeps the first visible tile when the container is resized', () => {
    const { el, slider, tick } = setup({ images: items(10), imageSize: { width: '25%', space: 0 } }, 1000);
    slider.next();
    tick(1000);
    slider.next();
    tick(1000);
    expect(translateX(el)).toBe(-500); // 2 tiles of 250px
    FakeResizeObserver.instances.at(-1)!.emit(800);
    tick();
    expect(translateX(el)).toBe(-400); // still tile 2, now 200px each
    expect(inner(el).style.transition).toBe('none');
  });

  it('skips the animation with prefers-reduced-motion', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    const { el, slider, tick } = setup({ images: items(8) });
    slider.next();
    tick();
    expect(inner(el).style.transition).toBe('none');
    tick(0);
    expect(isDisabled(el, 'prev')).toBe(false);
  });
});

describe('NgImageSliderComponent: autoplay', () => {
  it('slides every interval in infinite mode', () => {
    const { el, tick } = setup({ images: items(5), infinite: true, autoSlide: 1 });
    tick(1000);
    expect(translateX(el)).toBe(-422);
    tick(1000);
    expect(captions(el)[1]).toBe('Item 1');
  });

  it('does nothing without infinite (as in the originals)', () => {
    const { el, tick } = setup({ images: items(8), autoSlide: 1 });
    tick(5000);
    expect(translateX(el)).toBe(0);
  });

  it('pauses on hover, and not when stopOnHover is false', () => {
    const paused = setup({ images: items(5), infinite: true, autoSlide: { interval: 1, stopOnHover: true } });
    paused.el.dispatchEvent(new MouseEvent('mouseenter'));
    paused.tick(3000);
    expect(captions(paused.el)[1]).toBe('Item 0');
    paused.el.dispatchEvent(new MouseEvent('mouseleave'));
    paused.tick();
    paused.tick(2000);
    expect(captions(paused.el)[1]).toBe('Item 1');

    const running = setup({ images: items(5), infinite: true, autoSlide: { interval: 1, stopOnHover: false } });
    running.el.dispatchEvent(new MouseEvent('mouseenter'));
    running.tick(2000);
    expect(captions(running.el)[1]).toBe('Item 1');
  });

  it('pauses while keyboard focus is inside', () => {
    const matches = Element.prototype.matches;
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector: string) {
      return selector === ':focus-visible' ? true : matches.call(this, selector);
    });
    const { el, tick } = setup({ images: items(5), infinite: true, autoSlide: 1 });
    const tile = el.querySelector('.img-div[tabindex="0"]') as HTMLElement;
    tile.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    tick(3000);
    expect(captions(el)[1]).toBe('Item 0');
    tile.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
    tick();
    tick(2000);
    expect(captions(el)[1]).toBe('Item 1');
  });

  it('pauses while the page is hidden', () => {
    const { el, tick } = setup({ images: items(5), infinite: true, autoSlide: 1 });
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    tick(3000);
    expect(captions(el)[1]).toBe('Item 0');
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    tick();
    tick(2000);
    expect(captions(el)[1]).toBe('Item 1');
  });

  it('keeps playing when focus comes from a mouse click', () => {
    vi.spyOn(Element.prototype, 'matches').mockReturnValue(false);
    const { el, tick } = setup({ images: items(5), infinite: true, autoSlide: 1 });
    (el.querySelector('.img-div[tabindex="0"]') as HTMLElement).dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    tick(2000);
    expect(captions(el)[1]).toBe('Item 1');
  });

  it('lets the app become stable while autoplay runs (zone.js apps wait for this)', async () => {
    vi.useRealTimers();
    const fixture = TestBed.createComponent(NgImageSliderComponent);
    fixture.componentRef.setInput('images', items(5));
    fixture.componentRef.setInput('infinite', true);
    fixture.componentRef.setInput('autoSlide', 1);
    fixture.autoDetectChanges();
    const stable = fixture.whenStable().then(() => 'stable');
    const timeout = new Promise((resolve) => setTimeout(() => resolve('timed out'), 3000));
    expect(await Promise.race([stable, timeout])).toBe('stable');
    fixture.destroy();
  });

  it('silences the live region while autoplay runs', () => {
    const { el } = setup({ images: items(5), infinite: true, autoSlide: 1 });
    expect(el.querySelector('.nms-visually-hidden')?.getAttribute('aria-live')).toBe('off');
    expect(setup({ images: items(5) }).el.querySelector('.nms-visually-hidden')?.getAttribute('aria-live')).toBe('polite');
  });
});

describe('NgImageSliderComponent: keyboard', () => {
  const key = (target: EventTarget, type: string, k: string) =>
    target.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true }));

  it('moves with arrow keys while focus is inside', () => {
    const { el, tick } = setup({ images: items(8) });
    key(el.querySelector('.img-div')!, 'keydown', 'ArrowRight');
    tick(1000);
    expect(translateX(el)).toBe(-211);
    key(el.querySelector('.img-div')!, 'keydown', 'ArrowLeft');
    tick(1000);
    expect(translateX(el)).toBe(0);
  });

  it('ignores page-wide keys by default, so several sliders do not all move', () => {
    const { el, tick } = setup({ images: items(8) });
    key(document, 'keyup', 'ArrowRight');
    tick(1000);
    expect(translateX(el)).toBe(0);
  });

  it('listens page-wide with globalArrowKeys, like the originals', () => {
    const { el, tick } = setup({ images: items(8), globalArrowKeys: true });
    key(document, 'keyup', 'ArrowRight');
    tick(1000);
    expect(translateX(el)).toBe(-211);
    key(el.querySelector('.img-div')!, 'keydown', 'ArrowRight');
    tick(1000);
    expect(translateX(el)).toBe(-211); // the keydown was ignored; only the keyup moved it
  });

  it('does nothing when arrowKeyMove is false', () => {
    const { el, tick } = setup({ images: items(8), arrowKeyMove: false });
    key(el.querySelector('.img-div')!, 'keydown', 'ArrowRight');
    tick(1000);
    expect(translateX(el)).toBe(0);
  });

  it('activates a tile with Enter and Space', () => {
    const { el, imageClicks } = setup({ images: items(3) });
    key(el.querySelectorAll('.img-div')[1], 'keydown', 'Enter');
    key(el.querySelectorAll('.img-div')[2], 'keydown', ' ');
    key(el.querySelectorAll('.img-div')[2], 'keydown', 'a');
    expect(imageClicks).toEqual([1, 2]);
  });
});

describe('NgImageSliderComponent: swipe and click', () => {
  it('swipes with touch and mouse drag', () => {
    const { el, tick } = setup({ images: items(8) });
    pointer(inner(el), 'pointerdown', 500, 100, 0);
    pointer(inner(el), 'pointerup', 400, 105, 200);
    tick(1000);
    expect(translateX(el)).toBe(-211);
    pointer(inner(el), 'pointerdown', 400, 100, 2000, 'mouse');
    pointer(inner(el), 'pointerup', 500, 100, 2200, 'mouse');
    tick(1000);
    expect(translateX(el)).toBe(0);
  });

  it('does not treat the click that ends a mouse drag as a tile click', () => {
    const { el, imageClicks, tick } = setup({ images: items(8) });
    const tile = el.querySelectorAll('.img-div')[1] as HTMLElement;
    pointer(tile, 'pointerdown', 500, 100, 0, 'mouse');
    pointer(tile, 'pointerup', 400, 100, 100, 'mouse');
    tile.click();
    tick(1000);
    tile.click();
    expect(imageClicks).toEqual([1]);
  });

  it('treats short movements as clicks', () => {
    const { el, imageClicks, tick } = setup({ images: items(8) });
    const tile = el.querySelectorAll('.img-div')[2] as HTMLElement;
    pointer(tile, 'pointerdown', 500, 100, 0, 'mouse');
    pointer(tile, 'pointerup', 510, 100, 100, 'mouse');
    tile.click();
    tick();
    expect(imageClicks).toEqual([2]);
    expect(tile.classList).toContain('selected-image');
  });

  it('ignores right-button drags and cancelled pointers', () => {
    const { el, tick } = setup({ images: items(8) });
    const right = new MouseEvent('pointerdown', { bubbles: true, clientX: 500, button: 2 });
    Object.defineProperty(right, 'pointerType', { value: 'mouse' });
    inner(el).dispatchEvent(right);
    pointer(inner(el), 'pointerup', 300, 100, 100, 'mouse');
    pointer(inner(el), 'pointerdown', 500, 100, 0);
    inner(el).dispatchEvent(new MouseEvent('pointercancel', { bubbles: true }));
    pointer(inner(el), 'pointerup', 300, 100, 100);
    tick(1000);
    expect(translateX(el)).toBe(0);
  });
});

describe('NgImageSliderComponent: data', () => {
  it('detects images pushed into the same array by a parent', async () => {
    @Component({
      imports: [NgImageSliderComponent],
      template: '<ng-image-slider [images]="images" /><button id="add" (click)="images.push(extra)">add</button>',
    })
    class Host {
      images = items(2);
      extra: SliderItem = { thumbImage: 'new.jpg', title: 'New' };
    }
    vi.useRealTimers();
    const fixture = TestBed.createComponent(Host);
    fixture.autoDetectChanges();
    await fixture.whenStable();
    (fixture.nativeElement.querySelector('#add') as HTMLElement).click();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('.img-div').length).toBe(3);
  });

  it('sorts by order without modifying the input; slideOrderType wins over orderType', () => {
    const images: SliderItem[] = [
      { thumbImage: 'a.jpg', title: 'A', order: 2 },
      { thumbImage: 'b.jpg', title: 'B', order: 1 },
      { thumbImage: 'c.jpg', title: 'C' },
    ];
    const snapshot = structuredClone(images);
    expect(captions(setup({ images }).el)).toEqual(['B', 'A', 'C']);
    expect(captions(setup({ images, orderType: 'DESC' }).el)).toEqual(['A', 'B', 'C']);
    expect(captions(setup({ images, orderType: 'DESC', slideOrderType: 'asc' }).el)).toEqual(['B', 'A', 'C']);
    expect(images).toEqual(snapshot);
  });

  it('emits imageClick with the index in display order', () => {
    const { el, imageClicks } = setup({ images: [{ thumbImage: 'a.jpg', order: 2 }, { thumbImage: 'b.jpg', order: 1 }] });
    (el.querySelectorAll('.img-div')[0] as HTMLElement).click();
    expect(imageClicks).toEqual([0]);
  });

  it('keeps the infinite position valid when items are removed', () => {
    const { el, fixture, slider, tick } = setup({ images: items(5), infinite: true });
    slider.next();
    tick(1000);
    slider.next();
    tick(1000);
    fixture.componentRef.setInput('images', items(2));
    tick();
    expect(captions(el)).toEqual(['Item 1', 'Item 0', 'Item 1']);
  });
});

describe('NgImageSliderComponent: legacy read-only fields', () => {
  it('exposes the original public state for custom navigation', () => {
    const { slider, tick } = setup({ images: items(8), defaultActiveImage: 2 });
    expect([slider.sliderPrevDisable, slider.sliderNextDisable]).toEqual([true, false]);
    expect(slider.totalImages).toBe(8);
    expect(slider.activeImageIndex).toBe(2);
    expect(slider.visiableImageIndex).toBe(0);
    expect(slider.ligthboxShow).toBe(false);

    slider.next();
    tick();
    expect([slider.sliderPrevDisable, slider.sliderNextDisable]).toEqual([true, true]); // sliding
    tick(1000);
    expect([slider.sliderPrevDisable, slider.sliderNextDisable]).toEqual([false, false]);
    expect(slider.visiableImageIndex).toBe(1);

    slider.showLightbox();
    tick();
    expect(slider.ligthboxShow).toBe(true);
  });

  it('can drive a custom navigation template', async () => {
    @Component({
      imports: [NgImageSliderComponent],
      template: `
        <ng-image-slider [images]="images" #nav />
        <button id="prev" [disabled]="nav.sliderPrevDisable" (click)="nav.prev()">Prev</button>
        <span id="pos">{{ nav.visiableImageIndex + 1 }} / {{ nav.totalImages }}</span>
      `,
    })
    class Host {
      images = items(8);
    }
    const fixture = TestBed.createComponent(Host);
    fixture.autoDetectChanges();
    TestBed.tick();
    TestBed.tick();
    const el: HTMLElement = fixture.nativeElement;
    expect((el.querySelector('#prev') as HTMLButtonElement).disabled).toBe(true);
    expect(el.querySelector('#pos')?.textContent).toBe('1 / 8');
    (el.querySelector('.next') as HTMLElement).click();
    vi.advanceTimersByTime(1000);
    TestBed.tick();
    expect((el.querySelector('#prev') as HTMLButtonElement).disabled).toBe(false);
    expect(el.querySelector('#pos')?.textContent).toBe('2 / 8');
  });
});

describe('NgImageSliderComponent: accessibility', () => {
  it('labels the region, arrows and tiles', () => {
    const { el } = setup({ images: items(8), ariaLabel: 'Gallery', prevLabel: 'Back', nextLabel: 'Forward' });
    const region = el.querySelector('.ng-image-slider')!;
    expect(region.getAttribute('aria-label')).toBe('Gallery');
    expect(region.getAttribute('aria-roledescription')).toBe('carousel');
    expect(arrow(el, 'prev').getAttribute('aria-label')).toBe('Back');
    expect(arrow(el, 'next').getAttribute('aria-label')).toBe('Forward');
    expect(arrow(el, 'prev').getAttribute('aria-disabled')).toBe('true');
    expect(el.querySelector('.img-div')!.getAttribute('aria-label')).toBe('1 of 8: Item 0');
  });

  it('is an unnamed group by default and a region when labelled', () => {
    const plain = setup({ images: items(2) }).el.querySelector('.ng-image-slider')!;
    expect(plain.getAttribute('role')).toBe('group');
    expect(plain.getAttribute('aria-label')).toBe('Image slider');
    const named = setup({ images: items(2), ariaLabel: 'Gallery' }).el.querySelector('.ng-image-slider')!;
    expect(named.getAttribute('role')).toBe('region');
  });

  it('names tiles with the alt text and a different caption; hides the duplicate caption', () => {
    const { el } = setup({
      images: [
        { thumbImage: 'a.jpg', alt: 'A dog', title: 'Rex at the beach' },
        { thumbImage: 'b.jpg', title: 'Same' },
        { thumbImage: 'c.jpg' },
      ],
    });
    const labels = [...el.querySelectorAll('.img-div')].map((t) => t.getAttribute('aria-label'));
    expect(labels).toEqual(['1 of 3: A dog, Rex at the beach', '2 of 3: Same', '3 of 3']);
    expect(el.querySelector('.caption')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('only lets fully visible tiles take focus', () => {
    const { el } = setup({ images: items(8) }); // 1000px shows 4 tiles of 211px
    const tabIndexes = [...el.querySelectorAll('.img-div')].map((t) => t.getAttribute('tabindex'));
    expect(tabIndexes).toEqual(['0', '0', '0', '0', '-1', '-1', '-1', '-1']);
  });

  it('resets scroll caused by focusing a clipped tile', () => {
    const { el } = setup({ images: items(8) });
    const main = el.querySelector('.main') as HTMLElement;
    main.scrollLeft = 50;
    main.dispatchEvent(new Event('scroll'));
    expect(main.scrollLeft).toBe(0);
  });
});

describe('NgImageSliderComponent: cleanup', () => {
  it('stops timers when destroyed mid-animation', () => {
    const { fixture, slider, arrowClicks } = setup({ images: items(5), infinite: true, autoSlide: 1 });
    slider.next();
    fixture.destroy();
    vi.advanceTimersByTime(10_000);
    expect(arrowClicks).toEqual([]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('removes its observers and listeners', () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    const { fixture } = setup({ images: items(3) });
    const observer = FakeResizeObserver.instances.at(-1)!;
    const disconnect = vi.spyOn(observer, 'disconnect');
    fixture.destroy();
    expect(disconnect).toHaveBeenCalled();
    expect(remove).toHaveBeenCalledWith('resize', expect.any(Function));
  });

  it('falls back to window resize without ResizeObserver', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const { el } = setup({ images: items(3) });
    expect(el.querySelectorAll('.img-div').length).toBe(3);
  });
});
