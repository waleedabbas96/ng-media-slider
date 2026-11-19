import { NgModule } from '@angular/core';
import { NgImageSliderComponent } from '../slider/image-slider.component';

/**
 * Compatibility module for apps migrating from `ng-image-slider` or
 * `ng-image-slider-v16`. New code can import `NgImageSliderComponent` directly.
 */
@NgModule({
  imports: [NgImageSliderComponent],
  exports: [NgImageSliderComponent],
})
export class NgImageSliderModule {}
