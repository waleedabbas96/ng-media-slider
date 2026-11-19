// The original README's "Setup" sample. Only the import path changed:
//   import { NgImageSliderModule } from 'ng-image-slider';
import { NgModule, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { NgImageSliderModule } from 'ng-media-slider';
import { App } from './app';
import { Sample } from './sample';

@NgModule({
  declarations: [App, Sample],
  imports: [BrowserModule, NgImageSliderModule],
  // A typical app migrating from Angular 14–18 still uses zone.js.
  providers: [provideBrowserGlobalErrorListeners(), provideZoneChangeDetection()],
  bootstrap: [App],
})
export class AppModule {}
