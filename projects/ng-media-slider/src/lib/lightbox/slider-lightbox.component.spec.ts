import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LightboxArrowEvent, SliderItem } from '../models';
import { NgImageSliderComponent } from '../slider/image-slider.component';

// Tests drive the lightbox through <ng-image-slider>, the way consumers use it.

class FakeResizeObserver {
  constructor(private readonly callback: ResizeObserverCallback) {}
  observe() {
    this.callback([{ contentRect: { width: 1000 } } as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
  disconnect() {
    /* nothing to release */
  }
}

const photos = (n: number): SliderItem[] =>
  Array.from({ length: n }, (_, i) => ({ thumbImage: `t${i}.jpg`, image: `i${i}.jpg`, title: `Photo ${i}` }));

interface Setup {
  fixture: ComponentFixture<NgImageSliderComponent>;
  el: HTMLElement;
  slider: NgImageSliderComponent;
  closes: number[];
  arrows: LightboxArrowEvent[];
  tick: (ms?: number) => void;
}

function setup(inputs: Record<string, unknown>): Setup {
  const fixture = TestBed.createComponent(NgImageSliderComponent);
  for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
  const closes: number[] = [];
  const arrows: LightboxArrowEvent[] = [];
  fixture.componentInstance.lightboxClose.subscribe(() => closes.push(1));
  fixture.componentInstance.lightboxArrowClick.subscribe((e) => arrows.push(e));
  fixture.autoDetectChanges();
  TestBed.tick();
  TestBed.tick();
  const tick = (ms = 0) => {
    vi.advanceTimersByTime(ms);
    TestBed.tick();
  };
  return { fixture, el: fixture.nativeElement, slider: fixture.componentInstance, closes, arrows, tick };
}

const dialog = (el: HTMLElement) => el.querySelector('dialog.ng-image-fullscreen-view') as HTMLDialogElement | null;
const track = (el: HTMLElement) => el.querySelector('.lightbox-image-main') as HTMLElement;
const lbArrow = (el: HTMLElement, which: 'prev' | 'next') => el.querySelector(`.lightbox-div .${which}`) as HTMLButtonElement;
const key = (target: EventTarget, k: string) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));

function openAt(s: Setup, index: number) {
  (s.el.querySelectorAll('.img-div')[index] as HTMLElement).click();
  s.tick();
  s.tick();
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
  document.body.style.overflow = '';
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('lightbox: opening and closing', () => {
  it('opens at the clicked image as a modal dialog and locks page scroll', () => {
    const s = setup({ images: photos(4) });
    expect(dialog(s.el)).toBeNull();
    openAt(s, 2);
    const d = dialog(s.el)!;
    expect(d.open).toBe(true);
    expect(track(s.el).style.transform).toBe('translate3d(-200%, 0, 0)');
    expect(s.el.querySelector('.lightbox-div .caption')?.textContent?.trim()).toBe('Photo 2');
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('does not open when imagePopup is false', () => {
    const s = setup({ images: photos(4), imagePopup: false });
    openAt(s, 1);
    expect(dialog(s.el)).toBeNull();
  });

  it('closes with the close button, emits once, and restores scroll and focus', () => {
    const s = setup({ images: photos(4) });
    const tile = s.el.querySelectorAll('.img-div')[1] as HTMLElement;
    tile.focus();
    openAt(s, 1);
    (s.el.querySelector('.lightbox-wrapper .close') as HTMLButtonElement).click();
    s.tick();
    expect(dialog(s.el)).toBeNull();
    expect(s.closes).toEqual([1]);
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(tile);
  });

  it('closes once on Escape, even if the dialog also fires cancel', () => {
    const s = setup({ images: photos(3) });
    openAt(s, 0);
    const d = dialog(s.el)!;
    key(d, 'Escape');
    d.dispatchEvent(new Event('cancel', { cancelable: true }));
    s.tick();
    expect(dialog(s.el)).toBeNull();
    expect(s.closes).toEqual([1]);
  });

  it('uses the native modal dialog when the browser has one, and closes it', () => {
    const showModal = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    });
    const close = vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    });
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { value: showModal, configurable: true });
    Object.defineProperty(HTMLDialogElement.prototype, 'close', { value: close, configurable: true });
    try {
      const s = setup({ images: photos(2) });
      openAt(s, 0);
      expect(showModal).toHaveBeenCalledTimes(1);
      s.slider.close();
      s.tick();
      expect(close).toHaveBeenCalledTimes(1);
    } finally {
      delete (HTMLDialogElement.prototype as { showModal?: unknown }).showModal;
      delete (HTMLDialogElement.prototype as { close?: unknown }).close;
    }
  });

  it('closes once when the browser fires cancel (Escape on a native modal)', () => {
    const s = setup({ images: photos(2) });
    openAt(s, 0);
    const cancel = new Event('cancel', { cancelable: true });
    dialog(s.el)!.dispatchEvent(cancel);
    s.tick();
    expect(cancel.defaultPrevented).toBe(true);
    expect(dialog(s.el)).toBeNull();
    expect(s.closes).toEqual([1]);
  });

  it('closes on Escape even when arrowKeyMove is false (DEV-11)', () => {
    const s = setup({ images: photos(3), arrowKeyMove: false });
    openAt(s, 0);
    key(dialog(s.el)!, 'Escape');
    s.tick();
    expect(s.closes).toEqual([1]);
  });

  it('closes when the dark area around an image is clicked, but not on video slides', () => {
    const s = setup({ images: [{ image: 'a.jpg' }, { video: 'clip.mp4' }] });
    openAt(s, 1);
    (s.el.querySelectorAll('.close-outside')[1] as HTMLElement).click();
    s.tick();
    expect(dialog(s.el)).not.toBeNull();
    (s.el.querySelectorAll('.close-outside')[0] as HTMLElement).click();
    s.tick();
    expect(dialog(s.el)).toBeNull();
  });

  it('showLightbox() opens at the selected tile, or the first; does nothing when empty', () => {
    const s = setup({ images: photos(3), defaultActiveImage: 1 });
    s.slider.showLightbox();
    s.tick();
    expect(track(s.el).style.transform).toBe('translate3d(-100%, 0, 0)');

    const empty = setup({ images: [] });
    empty.slider.showLightbox();
    empty.tick();
    expect(dialog(empty.el)).toBeNull();
  });

  it('pauses autoplay while open', () => {
    const s = setup({ images: photos(5), infinite: true, autoSlide: 1 });
    openAt(s, 1);
    const before = (s.el.querySelector('.main-inner') as HTMLElement).style.transform;
    s.tick(3000);
    expect((s.el.querySelector('.main-inner') as HTMLElement).style.transform).toBe(before);
  });

  it('restores page scroll when the slider is destroyed while open', () => {
    document.body.style.overflow = 'auto';
    const s = setup({ images: photos(3) });
    openAt(s, 0);
    expect(document.body.style.overflow).toBe('hidden');
    s.fixture.destroy();
    expect(document.body.style.overflow).toBe('auto');
  });
});

describe('lightbox: navigation', () => {
  it('moves with the arrows, emits lightboxArrowClick, and stops at the ends', () => {
    const s = setup({ images: photos(3) });
    openAt(s, 0);
    s.tick(1000);
    expect(lbArrow(s.el, 'prev').classList).toContain('disable');

    lbArrow(s.el, 'next').click();
    s.tick();
    expect(track(s.el).style.transform).toBe('translate3d(-100%, 0, 0)');
    expect(track(s.el).style.transition).toBe('transform 1s ease-in-out');
    expect(lbArrow(s.el, 'next').classList).toContain('disable'); // locked while sliding
    lbArrow(s.el, 'next').click();
    s.tick(1000);
    expect(track(s.el).style.transform).toBe('translate3d(-100%, 0, 0)');

    lbArrow(s.el, 'next').click();
    s.tick(1000);
    lbArrow(s.el, 'next').click();
    s.tick(1000);
    expect(track(s.el).style.transform).toBe('translate3d(-200%, 0, 0)');
    expect(lbArrow(s.el, 'next').classList).toContain('disable');
    expect(s.arrows).toEqual(['lightbox next', 'lightbox next']);

    lbArrow(s.el, 'prev').click();
    s.tick(1000);
    expect(s.arrows.at(-1)).toBe('lightbox previous');
    expect(s.el.querySelector('.lightbox-div .caption')?.textContent?.trim()).toBe('Photo 1');
  });

  it('wraps around without sliding through every image in infinite mode (DEV-12)', () => {
    // In infinite mode the first rendered tile is a copy of the last item, so open by index.
    const s = setup({ images: photos(3), infinite: true, defaultActiveImage: 2 });
    s.slider.showLightbox();
    s.tick();
    s.tick();
    lbArrow(s.el, 'next').click();
    s.tick();
    expect(track(s.el).style.transform).toBe('translate3d(0%, 0, 0)');
    expect(track(s.el).style.transition).toBe('none');
    expect(s.arrows).toEqual(['lightbox next']);
  });

  it('uses arrow keys inside the lightbox without moving the slider underneath', () => {
    const s = setup({ images: photos(8) });
    openAt(s, 0);
    key(dialog(s.el)!, 'ArrowRight');
    s.tick(1000);
    expect(track(s.el).style.transform).toBe('translate3d(-100%, 0, 0)');
    expect((s.el.querySelector('.main-inner') as HTMLElement).style.transform).toBe('translate3d(0px, 0, 0)');
    key(dialog(s.el)!, 'ArrowLeft');
    s.tick(1000);
    expect(track(s.el).style.transform).toBe('translate3d(0%, 0, 0)');
  });

  it('ignores arrow keys when arrowKeyMove is false', () => {
    const s = setup({ images: photos(3), arrowKeyMove: false });
    openAt(s, 0);
    key(dialog(s.el)!, 'ArrowRight');
    key(dialog(s.el)!, 'Tab');
    s.tick(1000);
    expect(track(s.el).style.transform).toBe('translate3d(0%, 0, 0)');
  });

  it('swipes', () => {
    const s = setup({ images: photos(3) });
    openAt(s, 0);
    const swipe = (type: string, x: number, t: number) => {
      const e = new MouseEvent(type, { bubbles: true, clientX: x, clientY: 100 });
      Object.defineProperty(e, 'timeStamp', { value: t });
      track(s.el).dispatchEvent(e);
    };
    swipe('pointerdown', 600, 0);
    swipe('pointerup', 450, 200);
    s.tick(1000);
    expect(track(s.el).style.transform).toBe('translate3d(-100%, 0, 0)');
    swipe('pointerdown', 600, 2000);
    track(s.el).dispatchEvent(new MouseEvent('pointercancel', { bubbles: true }));
    swipe('pointerup', 300, 2100);
    s.tick(1000);
    expect(track(s.el).style.transform).toBe('translate3d(-100%, 0, 0)');
  });

  it('shows pagination and only keeps media for the current slide and its neighbours', () => {
    const s = setup({ images: photos(6), paginationShow: true });
    openAt(s, 2);
    expect(s.el.querySelector('.popup-pagination')?.textContent?.trim()).toBe('3 of 6');
    const withMedia = [...s.el.querySelectorAll('.lightbox-image')].map((slide) => !!slide.querySelector('nms-media'));
    expect(withMedia).toEqual([false, true, true, true, false, false]);
    expect(s.el.querySelectorAll('.lightbox-image[inert]').length).toBe(5);
  });
});

describe('lightbox: media', () => {
  it('embeds YouTube from a validated id, autoplaying only the current slide', () => {
    const s = setup({
      images: [{ video: 'https://youtu.be/6pxRHBw-k8M' }, { video: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' }],
      videoAutoPlay: true,
      showVideoControls: false,
    });
    openAt(s, 0);
    const frames = s.el.querySelectorAll('iframe.youtube');
    expect(frames[0].getAttribute('src')).toBe('https://www.youtube.com/embed/6pxRHBw-k8M?autoplay=1&enablejsapi=1&controls=0');
    expect(frames[1].getAttribute('src')).toBe('https://www.youtube.com/embed/aqz-KE-bpKQ?autoplay=0&enablejsapi=1&controls=0');
  });

  it('pauses a YouTube player that is no longer shown, talking only to YouTube', () => {
    const s = setup({ images: [{ video: 'https://youtu.be/6pxRHBw-k8M' }, { image: 'b.jpg' }] });
    openAt(s, 0);
    const frame = s.el.querySelector('iframe.youtube') as HTMLIFrameElement;
    const post = vi.spyOn(frame.contentWindow!, 'postMessage');
    lbArrow(s.el, 'next').click();
    s.tick(1000);
    expect(post).toHaveBeenCalledWith(expect.stringContaining('pauseVideo'), 'https://www.youtube.com');
  });

  it('plays MP4 when shown with videoAutoPlay and pauses it when left', () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play');
    const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause');
    const s = setup({ images: [{ video: 'clip.mp4' }, { image: 'b.jpg' }], videoAutoPlay: true });
    openAt(s, 0);
    const video = s.el.querySelector('.lightbox-image video') as HTMLVideoElement;
    expect(video.getAttribute('src')).toBe('clip.mp4');
    expect(video.controls).toBe(true);
    expect(play).toHaveBeenCalled();
    pause.mockClear();
    lbArrow(s.el, 'next').click();
    s.tick(1000);
    expect(pause).toHaveBeenCalled();
  });

  it('toggles a video on click when controls are hidden', () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play');
    const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause');
    const s = setup({ images: [{ video: 'clip.mp4' }], showVideoControls: false });
    openAt(s, 0);
    const video = s.el.querySelector('.lightbox-image video') as HTMLVideoElement;
    expect(video.controls).toBe(false);
    play.mockClear();
    Object.defineProperty(video, 'paused', { value: true, configurable: true });
    video.click();
    expect(play).toHaveBeenCalledTimes(1);
    Object.defineProperty(video, 'paused', { value: false, configurable: true });
    pause.mockClear();
    video.click();
    expect(pause).toHaveBeenCalledTimes(1);
  });

  it('ignores video clicks when controls are shown', () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play');
    const s = setup({ images: [{ video: 'clip.mp4' }] });
    openAt(s, 0);
    play.mockClear();
    (s.el.querySelector('.lightbox-image video') as HTMLVideoElement).click();
    expect(play).not.toHaveBeenCalled();
  });

  it('shows base64 images and the spinner until the image loads', () => {
    const data = 'data:image/png;base64,iVBORw0KGgo=';
    const s = setup({ images: [{ image: data, title: 'Inline' }] });
    openAt(s, 0);
    const img = s.el.querySelector('.lightbox-image img') as HTMLImageElement;
    expect(img.getAttribute('src')).toBe(data);
    expect(img.alt).toBe('Inline');
    expect(s.el.querySelector('.pre-loader')).not.toBeNull();
    expect(s.el.querySelector('nms-media')?.classList).toContain('ng-fullimage-loading');
    img.dispatchEvent(new Event('load'));
    s.tick();
    expect(s.el.querySelector('.pre-loader')).toBeNull();
    expect(s.el.querySelector('nms-media')?.classList).not.toContain('ng-fullimage-loading');
  });

  it('swaps in fallbackImage.image once, then gives up and hides the spinner', () => {
    const s = setup({ images: [{ image: 'broken.jpg' }], fallbackImage: { image: 'fallback.jpg' } });
    openAt(s, 0);
    const img = s.el.querySelector('.lightbox-image img') as HTMLImageElement;
    img.dispatchEvent(new Event('error'));
    expect(img.getAttribute('src')).toBe('fallback.jpg');
    img.dispatchEvent(new Event('error'));
    s.tick();
    expect(s.el.querySelector('.pre-loader')).toBeNull();
  });

  it('falls back to thumbImage, and shows a message when there is nothing to show', () => {
    const s = setup({ images: [{ thumbImage: 'thumb.jpg' }, { title: 'Nothing' }] });
    openAt(s, 0);
    expect((s.el.querySelector('.lightbox-image img') as HTMLImageElement).getAttribute('src')).toBe('thumb.jpg');
    expect(s.el.querySelectorAll('.lightbox-image')[1].querySelector('.invalid-msg')?.textContent).toContain('Invalid file format');
  });

  it('hides the spinner once a video or player is ready, or a video fails', () => {
    const video = setup({ images: [{ video: 'clip.mp4' }] });
    openAt(video, 0);
    (video.el.querySelector('.lightbox-image video') as HTMLVideoElement).dispatchEvent(new Event('loadeddata'));
    video.tick();
    expect(video.el.querySelector('.pre-loader')).toBeNull();

    const broken = setup({ images: [{ video: 'missing.mp4' }] });
    openAt(broken, 0);
    (broken.el.querySelector('.lightbox-image video') as HTMLVideoElement).dispatchEvent(new Event('error'));
    broken.tick();
    expect(broken.el.querySelector('.pre-loader')).toBeNull();

    const youtube = setup({ images: [{ video: 'https://youtu.be/6pxRHBw-k8M' }] });
    openAt(youtube, 0);
    (youtube.el.querySelector('iframe.youtube') as HTMLIFrameElement).dispatchEvent(new Event('load'));
    youtube.tick();
    expect(youtube.el.querySelector('.pre-loader')).toBeNull();
  });
});
