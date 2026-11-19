# Migrating from ng-image-slider or ng-image-slider-v16

`ng-media-slider` keeps the selector (`<ng-image-slider>`), every input, output and public method, and every CSS class name of both packages. For most apps, migrating means changing the import path.

| You use | Last version | Angular it installs on |
|---|---|---|
| `ng-image-slider` | 10.0.0 | 18.2 only (`~18.2.11`) |
| `ng-image-slider-v16` | 1.0.1 (same code as `ng-image-slider@7.0.1`) | 16.x only (`^16.2.2`); its README says 14 |
| **`ng-media-slider`** | 1.x | **20, 21 and 22**, with zone.js or zoneless |

Update your app to Angular 20 or later first (`ng update`), then follow the steps below.

## 1. Swap the package

```bash
npm uninstall ng-image-slider ng-image-slider-v16
npm install ng-media-slider
```

## 2. Change the import path

```ts
// before
import { NgImageSliderModule, NgImageSliderComponent } from 'ng-image-slider';     // or 'ng-image-slider-v16'
// after
import { NgImageSliderModule, NgImageSliderComponent } from 'ng-media-slider';
```

That is all most apps need. `NgImageSliderModule`, `NgImageSliderComponent` and `NgImageSliderService` keep their names.

Standalone components can import the component directly instead of the module:

```ts
@Component({ imports: [NgImageSliderComponent], /* … */ })
```

## 3. Check these behaviour changes

All of these are intentional, and most are bug fixes.

### Things you might notice

| Change | Why | If you need the old behaviour |
|---|---|---|
| **Arrow keys only move the slider that has focus.** The originals moved every slider on the page on any ←/→ press. | Several sliders on one page all moved together. | `[globalArrowKeys]="true"` |
| **Arrows are `<button>` elements** (were `<span>` in ng-image-slider, `<a>` in v16). Same classes. | Keyboard and screen-reader access. | Change CSS written as `span.prev` / `a.next` to `.prev` / `.next`. |
| **Your `images` array is no longer sorted in place, and no `index` field is added to your objects.** | The originals changed your data. | Sort it yourself if your own code relied on the order. |
| **The lightbox is a native `<dialog>`.** Focus stays inside it while open and returns to the tile afterwards. | Accessibility. | Your `.ng-image-fullscreen-view` CSS still applies; the browser's default dialog styles are reset. |
| **Changing a property of an existing item isn't picked up** (`images[0].thumbImage = …`). Adding, removing or replacing items still is. | The slider no longer re-checks every item on every change detection. | Replace the item: `images[0] = { ...images[0], thumbImage: … }`. |
| **Some inputs are now typed.** A value of the wrong type that used to slip through, such as `[slideImage]="'2'"`, is now a template error under `strictTemplates`. Every form the original READMEs show still compiles. | Type safety. | Pass the documented type (`[slideImage]="2"`). |
| **Destroying the slider while the lightbox is open doesn't emit `lightboxClose`.** Page scroll and focus are still restored. | Angular doesn't allow outputs to emit after destroy. | Handle it in your component's own destroy logic. |

### Bugs that are fixed

- **Escape** emitted `lightboxClose` twice; it now emits once. It also closes the lightbox when `arrowKeyMove` is false.
- **`infinite` in the lightbox** enabled both arrows but never wrapped around; it now wraps.
- **"N of M" pagination** skipped numbers with a large `space`.
- **v16 only: off-by-margin position.** The track started `2 × space` px to the left, and "previous" was enabled on first load.
- **Right-to-left pages:** the slider moved into empty space.
- **Autoplay with zone.js** kept the app from ever becoming stable, which blocks hydration and service-worker registration.
- **Values that broke the slider** are now ignored: a negative or invalid `autoSlide`, and a `slideImage` below 1.
- **Video and YouTube** URLs are no longer trusted without checks. Pausing videos only affects the lightbox's own players, not every video and iframe on the page.

### New for ng-image-slider-v16 users

These existed in `ng-image-slider` 8–10 but not in v16:
- `fallbackImage` input: `{ image?, thumbImage? }`, shown when an image fails to load.
- Lightbox loading spinner that stays until the image has actually loaded (v16 showed it for a fixed 500 ms).

v16's alt/title behaviour (`alt` falls back to `title` and the other way round) is kept and on by default. `ng-image-slider@10` didn't do this; set `[altFallbackToTitle]="false"` if you need its behaviour.

## 4. Optional: use what's new

| Feature | How |
|---|---|
| Accessible name for the slider | `ariaLabel="Product photos"` (makes it a landmark region) |
| Translated button labels | `prevLabel`, `nextLabel`, `closeLabel` |
| Theme without overriding classes | CSS custom properties such as `--nms-arrow-background` (see the README) |
| Typed items | `import { SliderItem } from 'ng-media-slider'` |
| WebM / Ogg video, YouTube Shorts | Just use the URLs |

## Unchanged on purpose

These original behaviours are kept so existing apps don't change:
- `autoSlide` only works with `infinite`, and values above 5 are accepted (10 means 10 seconds).
- An item with `order: 0` sorts like an item without an order.
- `%` heights in `imageSize` are relative to the window, not the slider.
- `close()` emits `lightboxClose` even if the lightbox wasn't open.
- `NgImageSliderService.orderArray()` still sorts the array you pass in place, and `base64FileExtension()` still returns the first 11 characters of a string that isn't a `data:` URI.

The full list of differences, each with a test, is in the repository: [parity-fixtures/README.md](https://github.com/waleedabbas96/ng-media-slider/blob/main/projects/ng-media-slider/src/parity-fixtures/README.md).
