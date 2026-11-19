import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  it('renders all three sliders', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('ng-image-slider').length).toBe(3);
    expect(fixture.nativeElement.querySelectorAll('ng-image-slider .img-div').length).toBeGreaterThanOrEqual(8);
  });
});
