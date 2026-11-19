import { TestBed } from '@angular/core/testing';
import { v10 } from '../../parity-fixtures/fixtures';
import { NgImageSliderComponent } from './image-slider.component';

/** Public methods consumers call through @ViewChild in the originals. */
interface LegacyApi {
  close?: () => void;
  showLightbox?: () => void;
  next?: () => void;
  prev?: () => void;
}

describe('NgImageSliderComponent clicks (parity with imageOnClick()/close())', () => {
  for (const c of v10.clicks) {
    it(`imagePopup=${c.input.imagePopup}: click item ${c.input.clicked}, then close()`, async () => {
      const fixture = TestBed.createComponent(NgImageSliderComponent);
      fixture.componentRef.setInput('images', Array.from({ length: 4 }, (_, i) => ({ thumbImage: `t${i}.jpg`, image: `i${i}.jpg` })));
      fixture.componentRef.setInput('imagePopup', c.input.imagePopup);
      fixture.autoDetectChanges(); // needed in zone.js mode; already on when zoneless
      await fixture.whenStable();

      const clicks: number[] = [];
      const closes: unknown[] = [];
      fixture.componentInstance.imageClick.subscribe((i: number) => clicks.push(i));
      const api = fixture.componentInstance as unknown as LegacyApi & { lightboxClose?: { subscribe(fn: () => void): void } };
      api.lightboxClose?.subscribe(() => closes.push(null));

      (fixture.nativeElement.querySelectorAll('.img-div')[c.input.clicked] as HTMLElement).click();
      await fixture.whenStable();

      expect(clicks).toEqual(c.afterClick.imageClick);
      expect(!!fixture.nativeElement.querySelector('.ng-image-fullscreen-view')).toBe(c.afterClick.lightboxOpen);
      expect(fixture.nativeElement.querySelectorAll('.img-div')[c.input.clicked].classList.contains('selected-image')).toBe(true);

      expect(api.close).toBeTypeOf('function');
      api.close?.();
      await fixture.whenStable();
      expect(!!fixture.nativeElement.querySelector('.ng-image-fullscreen-view')).toBe(c.afterClose.lightboxOpen);
      expect(closes.length).toBe(c.afterClose.lightboxClose);
    });
  }

  it('exposes the legacy public methods', () => {
    const api = TestBed.createComponent(NgImageSliderComponent).componentInstance as unknown as LegacyApi;
    for (const name of ['next', 'prev', 'close', 'showLightbox'] as const) {
      expect(api[name], name).toBeTypeOf('function');
    }
  });
});
