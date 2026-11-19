// Runs the original README samples (see app.ts, app.html, sample.ts) against ng-media-slider,
// in an NgModule app with zone.js, the setup most apps migrating from Angular 14–18 have.
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { App } from './app';
import { AppModule } from './app-module';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('original README samples', () => {
  let fixture: ComponentFixture<App>;
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      // The app's own module, as the README sets it up (NgImageSliderModule + zone.js).
      imports: [AppModule],
    }).compileComponents();
    fixture = TestBed.createComponent(App);
    fixture.autoDetectChanges();
    await fixture.whenStable();
    el = fixture.nativeElement;
  });

  afterEach(() => fixture.destroy());

  it('renders every slider from the samples', () => {
    expect(el.querySelectorAll('ng-image-slider').length).toBe(6);
  });

  it('sorts by the documented order key (the base64 item has order: 1)', () => {
    const first = el.querySelector('ng-image-slider .img-div img') as HTMLImageElement;
    expect(first.getAttribute('src')).toMatch(/^data:image\/png;base64,/);
  });

  it('renders the documented video formats', () => {
    const videos = el.querySelectorAll('ng-image-slider')[1];
    const tiles = videos.querySelectorAll('.img-div');
    expect(tiles[0].querySelector('img')?.getAttribute('src')).toBe('https://img.youtube.com/vi/6pxRHBw-k8M/0.jpg');
    expect(tiles[1].querySelector('video')?.getAttribute('src')).toBe('assets/video/movie.mp4');
    expect(tiles[2].querySelector('img')?.getAttribute('src')).toBe('assets/img/slider/2_min.jpeg');
  });

  it('moves the slider from the custom navigation buttons (slider.next() / slider.prev())', async () => {
    const sample = el.querySelector('sample') as HTMLElement;
    const inner = () => (sample.querySelector('.main-inner') as HTMLElement).style.transform;
    const [prev, next] = [...sample.querySelectorAll(':scope > button')] as HTMLButtonElement[];
    expect(inner()).toBe('translate3d(0px, 0, 0)');
    next.click();
    await wait(1100);
    await fixture.whenStable();
    expect(inner()).toBe('translate3d(-211px, 0, 0)');
    prev.click();
    await wait(1100);
    await fixture.whenStable();
    expect(inner()).toBe('translate3d(0px, 0, 0)');
  });

  it('emits the documented outputs through the lightbox', async () => {
    const slider = el.querySelector('#all-inputs') as HTMLElement;
    (slider.querySelectorAll('.img-div')[1] as HTMLElement).click();
    await fixture.whenStable();
    const dialog = slider.querySelector('dialog.ng-image-fullscreen-view') as HTMLElement;
    expect(dialog).not.toBeNull();
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await fixture.whenStable();
    expect(slider.querySelector('dialog')).toBeNull();
    const app = fixture.componentInstance;
    expect(app.events[0]).toMatch(/^imageClick \d$/);
    expect(app.events).toContain('lightboxClose');
    expect(app.events.filter((e) => e === 'lightboxClose').length).toBe(1);
  });
});
