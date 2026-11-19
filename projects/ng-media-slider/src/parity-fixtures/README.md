# Parity fixtures

Recorded behaviour of the two packages we replace. These recordings are the spec for
`src/lib/core/*` and for the slider component.

| File | Recorded from |
|---|---|
| `v10.json` | `ng-image-slider@10.0.0` (primary reference) |
| `v16.json` | `ng-image-slider-v16@1.0.1`, which is the `ng-image-slider@7.0.1` source rebuilt for Angular 16 |

## How they are made

`npm run parity:record` runs [`tools/parity/record.mjs`](../../../../tools/parity/record.mjs).
It loads the original compiled bundles from `tools/parity/vendor/` (MIT, unmodified) and
creates the original classes directly, without rendering them. It then calls their real
methods with fake timers, a fake window size and fake element widths, and writes what they
produce. Nothing is typed in by hand. Re-record only when you add a scenario to the
recorder; the fixtures are committed.

Areas recorded: media detection (26 URLs × tile/lightbox × autoplay × controls),
input normalisation (9 inputs, about 100 values), ordering, layout (13 scenarios),
finite and infinite navigation (7 scenarios, state during and after each animation),
resize, swipe thresholds, keyboard, lightbox navigation, and clicks/close.

## How the specs use them

| Spec | Covers |
|---|---|
| `fixtures-agree.parity.spec.ts` | The two packages agree except D1 (`fallbackImage`) and D5 (offset) |
| `lib/core/media-detect.parity.spec.ts` | `detectMedia` |
| `lib/core/normalize-inputs.parity.spec.ts` | `normalize*` input transforms |
| `lib/core/ordering.parity.spec.ts` | `orderItems` |
| `lib/core/track-engine.parity.spec.ts` | `measureTrack`, finite/infinite movement, arrows, `arrowClick` payloads, resize |
| `lib/core/interaction.parity.spec.ts` | Swipe, keyboard, lightbox navigation |
| `lib/slider/image-slider.parity.spec.ts` | Click → lightbox → `close()` on the real component |

Run them all with `npm run test:parity`. The core specs pass and also run in `npm run test:ci`.
`image-slider.parity.spec.ts` is kept out of `test:ci` (see the `exclude` in `angular.json`)
until phases 4–5 add the lightbox and the legacy `next()` / `prev()` / `close()` /
`showLightbox()` methods. Remove the exclude once it passes.

## Deviations: where we intentionally differ from the recordings

Each one is marked in the specs with its ID. Everything else must match the recording exactly.

| ID | Area | Original behaviour (recorded) | New behaviour |
|---|---|---|---|
| DEV-01 | Media | `.webm` / `.ogg` treated as images, so they show as broken images | Treated as video |
| DEV-02 | Media | YouTube Shorts URLs passed to `<img>` as a page URL | Recognised as YouTube (thumbnail in tiles, embed in lightbox) |
| DEV-04 | `autoSlide` | Negative numbers give a negative interval (-1000 ms); objects with an out-of-range or missing `interval` give `NaN` | Treated as off (0) |
| DEV-05 | `slideImage` | Negative values accepted (slides backwards) | Values below 1 become 1 |
| DEV-06 | `orderType` | Unknown strings kept as-is (e.g. `'RANDOM'`) and sorted as ASC | Normalised to `'ASC'`; same visible result |
| DEV-07 | Ordering | Sorts the consumer's array in place and adds an `index` field to their objects | Returns a new array; inputs untouched |
| DEV-09 | Layout (v16 only) | Track starts `2 × space` px to the left, so "previous" is enabled on first load and stays off after every resize | Uses v10's position (plan D5) |
| DEV-10 | Pagination | Visible index divides by tile width without margins, so "N of M" skips with a large `space` (2 → 4) | Divides by the full step (tile + margins) |
| DEV-11 | Lightbox keys | Escape ignored when `arrowKeyMove` is false | Escape always closes |
| DEV-12 | Lightbox `infinite` | Both arrows enabled, but it never moves past the first or last image | Wraps around |
| DEV-13 | SSR height | 200px tile height on the server, 205px in the browser (layout shift on hydration) | 205px on both |

Component-level changes (phase 4), covered by `lib/slider/image-slider.component.spec.ts`:

| Area | Original | New |
|---|---|---|
| Arrow keys | Every slider on the page listens to `document` keyup | Only the slider that has focus reacts. `[globalArrowKeys]="true"` restores page-wide keys |
| Autoplay pause | Hover over tiles or the arrows (the next arrow ignored `stopOnHover`) | Hover anywhere on the slider (respects `stopOnHover`), keyboard focus inside it, or a hidden browser tab |
| Arrows | `<span>` / `<a>`, not focusable | `<button>` with the same classes, `aria-label` and `aria-disabled` |
| Tiles | Not focusable | Fully visible tiles take focus; Enter/Space click them |
| Movement | `margin-left` animation; `setTimeout` state changes needed zone.js | `transform` animation; signals, so it works without zone.js |
| Swipe | Touch only | Touch, pen and mouse drag (the click ending a drag is ignored) |
| Reduced motion | Always animated | No animation when the OS asks for reduced motion |
| `images.push()` | Detected through `ngDoCheck` length checks | Still detected (any added, removed or replaced item); changes to a property of an existing item are not, so replace the object |

Lightbox changes (phase 5), covered by `lib/lightbox/slider-lightbox.component.spec.ts`:

| Area | Original | New |
|---|---|---|
| Container | Fixed `<div>` overlay | Native modal `<dialog>`: focus stays inside, the page behind is inert, focus returns to the tile on close |
| Escape | Handled by both the slider and the lightbox, so `close` could emit twice | Emits `lightboxClose` once |
| Keys while open | Lightbox keys, plus the slider's own listener | Only the lightbox reacts; the slider underneath doesn't move |
| Slide width | Measured from `window.innerWidth` | CSS (`100%` per slide), so resizing needs no script |
| Video pause | Paused every `<video>` on the page and posted to every `<iframe>` with origin `'*'` | Pauses only its own slides, and posts only to `https://www.youtube.com` |
| Trusted URLs | `bypassSecurityTrustResourceUrl` on every URL | Only the YouTube embed URL, rebuilt from a validated 11-character ID |
| Loading | All slides' media rendered at once; spinner shown 500 ms (v16) or never (v10) | Media only for the current slide and its neighbours; spinner until the current media has loaded |
| No `image` | Empty slide | Uses `thumbImage`; "Invalid file format" if there is nothing at all |
| Infinite wrap | Not supported (DEV-12) | Jumps from last to first (and back) without sliding past every image |
| Destroyed while open | Called `close()`, emitting `lightboxClose` | Restores page scroll and focus, but doesn't emit (Angular forbids emitting after destroy) |

Compatibility layer (phase 6):

| Area | Original | New |
|---|---|---|
| `NgImageSliderService` | Provided by `NgImageSliderModule` | `providedIn: 'root'`, deprecated. `isBase64`, `base64FileExtension` and `orderArray` match the recordings (`service` in the fixtures), including `orderArray` sorting in place and `base64FileExtension` returning the first 11 characters of a non-`data:` string; the sort is now stable. `isImageExist` resolves `false` outside a browser |
| Public fields | Mutable fields such as `sliderPrevDisable`, `visiableImageIndex`, `totalImages`, `activeImageIndex`, `ligthboxShow` | Same names, read-only getters that stay in sync (usable in templates) |
| Autoplay with zone.js | `setInterval` inside the Angular zone, so the app never became stable (hydration, `isStable`, service worker registration waited forever) | Runs outside the zone and only in the browser |
| Input types | Several inputs were untyped (`any`) | Typed (`ImageSize`, `AutoSlideInput`, …). The README forms compile under `strictTemplates`; a value of a wrong type that used to slip through (for example `[slideImage]="'2'"`) is now a template error |

Hardening (phase 7), covered by `e2e/` (real browser) and the unit specs:

| Area | Before | Now |
|---|---|---|
| Right-to-left pages | The track started at the right edge and "next" slid into empty space | The track always lays out left-to-right; captions still follow `direction` |
| Landmarks | (phase 4) Every slider was a `region` named "Image slider", indistinguishable when there are several | `group` by default; `region` when you set `ariaLabel` |
| Tile names | Caption text read twice (tile name + caption) | Caption hidden from screen readers; the tile name includes it when it differs from `alt` |

Quirks kept on purpose, because changing them could break existing apps:
- `autoSlide` values above 5 are accepted (10 means 10 s), even though both READMEs say the maximum is 5.
- `autoSlide` does nothing unless `infinite` is true.
- `close()` emits `lightboxClose` even when no lightbox was open.
- An `order` of `0` sorts like a missing order.
- `%` heights are relative to the viewport, not the container.
- Infinite mode only puts copies of the last `slideImage` items in front of the list.
