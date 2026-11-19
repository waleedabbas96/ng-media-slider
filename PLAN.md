# ng-image-slider: what it is, and the plan for our own Angular 22 package

How we got here: we downloaded `ng-image-slider@10.0.0` (the latest version, published 2024-11-14) from npm. Its source map carries the full original TypeScript, HTML and SCSS, so we pulled the source out of it. That recovered source is in [`reference/ng-image-slider-10.0.0/`](reference/ng-image-slider-10.0.0/) (MIT, © 2018 sanjay verma). Everything below comes from reading that code, not from guessing what the README means.

---

## 1. Why it is "Angular 18 only"

| Cause | Evidence | Effect on Angular 19–22 |
|---|---|---|
| Peer range is **`~18.2.11`** (tilde) | `package.json` peerDependencies | npm refuses to install on 19+ unless you pass `--legacy-peer-deps` / `--force`. **This is the main blocker.** |
| Compiled with partial Ivy, Angular 18.2.11 | `ɵɵngDeclare*` `minVersion: "14.0.0", version: "18.2.11"` | Newer compilers usually still link this. It isn't the real problem. |
| NgModule-only, `CommonModule` directives (`*ngIf`, `*ngFor`, `ngClass`, `ngStyle`) | `ng-image-slider.module.ts` | Still works today, but the old structural directives are deprecated. |
| All state changes happen inside `setTimeout`/`setInterval` and plain fields | Slider and lightbox components | **Breaks under zoneless change detection, which is the default since Angular 21.** Animations finish but the view doesn't update: arrows stay disabled, the infinite loop doesn't reset, autoplay doesn't render. |

**Conclusion:** raising the peer range isn't enough. The component depends on zone.js, so it needs a rewrite for modern Angular, not just a version bump.

---

## 2. How the original is built

```
NgImageSliderModule  (NgModule, provides NgImageSliderService)
└── <ng-image-slider>   NgImageSliderComponent   (522 LOC, ViewEncapsulation.None, global SCSS ~9 KB + 7 base64 icons)
    ├── <custom-img>    SliderCustomImageComponent  (media-type detection & rendering)
    └── <slider-lightbox> SliderLightboxComponent  (full-screen popup)
          └── <custom-img>
NgImageSliderService: isBase64(), base64FileExtension(), orderArray(), isImageExist()
```

Public exports: `NgImageSliderModule`, `NgImageSliderComponent`, `NgImageSliderService`.

### 2.1 Public API (the contract we must keep for drop-in replacement)

**Inputs on `<ng-image-slider>`**

| Input | Accepted values → normalisation | Default |
|---|---|---|
| `images` | `Array<SliderItem>` (see 2.2) | `[]` |
| `imageSize` | `{width?, height?, space?}`. Width/height can be a number, `'Npx'`, `'N%'` or a numeric string. **Width % is relative to the slider container. Height % is relative to `window.innerHeight`.** | `{205, 200, space 3}` |
| `infinite` | boolean | `false` |
| `imagePopup` | boolean (opens the lightbox on click) | `true` |
| `animationSpeed` | number 0.1–5 (seconds); out of range is ignored | `1` |
| `slideImage` | number of items moved per step (rounded) | `1` |
| `autoSlide` | `number` 1–5 s, `true` (= 1 s), or `{interval: 1–5, stopOnHover?: boolean}`. **Only works when `infinite` is true.** | off |
| `showArrow` | boolean | `true` |
| `arrowKeyMove` | boolean (←/→ keys on the document) | `true` |
| `videoAutoPlay` | boolean (lightbox only) | `false` |
| `showVideoControls` | boolean | `true` |
| `direction` | `'ltr' \| 'rtl' \| 'auto'` (only sets `dir` on captions) | `'ltr'` |
| `orderType` | `'ASC' \| 'DESC'`. **The README calls it `slideOrderType`, which is wrong.** | `'ASC'` |
| `paginationShow` | boolean (shows "N of M") | `false` |
| `manageImageRatio` | boolean (adds the `.ratio` class, object-fit) | `false` |
| `defaultActiveImage` | index that gets the `.selected-image` class | `-1` |
| `lazyLoading` | boolean → `loading="lazy"` on img/iframe | `false` |
| `fallbackImage` | `{image?, thumbImage?}`, used on `<img>` error after a preload check | none |

**Outputs**

| Output | Payload |
|---|---|
| `imageClick` | `number`: original index |
| `arrowClick` | `{action: 'next'\|'previous', prevDisable?, nextDisable?}`. Fires **after the animation ends**. The disable flags are only included when not infinite. |
| `lightboxArrowClick` | `'lightbox next' \| 'lightbox previous'` |
| `lightboxClose` | `void` |

**Public methods people call through `@ViewChild`:** `next()`, `prev()`, `close()`, `showLightbox()`, `imageOnClick(i)`.

**CSS class names that consumers override** (the styles are global because encapsulation is `None`): `.ng-image-slider`, `.ng-image-slider-container`, `.main`, `.main-inner`, `.img-div`, `.image-popup`, `.selected-image`, `.caption`, `.prev`, `.next`, `.icons`, `.disable`, `.ng-main-pagination`, `.ng-image-fullscreen-view`, `.lightbox-wrapper`, `.lightbox-div`, `.lightbox-image-main`, `.lightbox-image`, `.close`, `.close-outside`, `.popup-pagination`, `.custom-image-main`, `.image`, `.youtube`, `.video`, `.youtube-icon`, `.ratio`, `.invalid-msg`, `.pre-loader`, `.mnml-spinner`. Responsive breakpoints are at 1199/991/768/576 px.

### 2.2 Item model (untyped `Array<object>` in the original)

```ts
interface SliderItem {
  image?: string;       // full image (lightbox): URL or data:image/...;base64
  thumbImage?: string;  // slider tile
  video?: string;       // YouTube URL or .mp4 URL/base64
  posterImage?: string; // tile image for a video
  title?: string;       // caption + title attr
  alt?: string;
  order?: number;       // enables sorting via orderType
}
```

### 2.3 Behaviour spec (what to reproduce)

- **Tile source:** `thumbImage || posterImage || video`. **Lightbox source:** `image || video`. A tile counts as a video if it has `posterImage` or `video`, and then shows a play badge.
- **Media detection** (`custom-img`):
  - It matches YouTube URLs with `/^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=|\?v=)([^#\&\?]*).*/` and an 11-character ID.
  - In a tile it shows `https://img.youtube.com/vi/{id}/0.jpg`.
  - In the lightbox it embeds `https://www.youtube.com/embed/{id}?autoplay=0|1&enablejsapi=1&controls=0|1`.
  - The file extension is parsed from the URL, or from the data URI for base64.
  - Image extensions are jpeg/jpg/gif/png. Video extensions are mp4 only. Anything else falls back to image.
- **Layout:**
  - Container width comes from `offsetWidth`.
  - Each tile's width is the tile width plus `2*space` of margin.
  - The track width is the item count times that value.
  - The track moves through `margin-left` with a CSS transition `all {speed}s ease-in-out`.
  - Layout is recalculated on `window:resize`.
- **Finite mode:**
  - `prev` / `next` move by `slideImage` tiles and clamp so the last tile sits flush with the right edge.
  - Arrows are disabled at the ends.
  - Both arrows are disabled for `speed` seconds while the track moves.
- **Infinite mode:**
  - The last `slideImage` items are put in front of the list.
  - On next, it animates to `-2 × step`, then after `speed` it rotates the array and snaps back to `-step` with no transition. Prev works the same way in the other direction.
  - Autoplay uses `setInterval(next, interval)`. It pauses on hover over tiles and the prev arrow. The next arrow always pauses it, which is an inconsistency.
- **Swipe:**
  - Touch only, with no mouse drag.
  - A swipe counts if it takes under 1000 ms, moves more than 30 px horizontally, and is more horizontal than 3× its vertical movement.
- **Keyboard:**
  - A `document:keyup` listener handles ←/→ for the slider when the lightbox is closed, and Esc closes the lightbox.
  - The lightbox has its own document listener for ←/→/Esc, and it only works when `arrowKeyMove` is true.
- **Lightbox:**
  - Full-viewport strip, one slide per `window.innerWidth`, moved with `margin-left`.
  - Sets `body.style.overflow = hidden` while open.
  - On every move it pauses **every** `<video>` and posts a `pauseVideo` message to **every** `<iframe>` on the page, with target origin `'*'`.
  - Clicking the backdrop closes it, except on video slides.
  - The caption shows the item title.
  - `infinite` only stops the arrows from disabling at the ends. It doesn't wrap around.
- **Runtime changes:**
  - `ngOnChanges` reacts to a new `images` array reference.
  - `ngDoCheck` re-syncs whenever `images.length` changes, which catches `push`.
  - Changes to `imageSize` trigger a new layout.
- **Ordering:** if any item has `order`, the array is sorted **in place**. Items without an order go last. Each item also gets an `index` property **written onto the consumer's objects**.

### 2.4 Defects and risks found in the original (to fix, not copy)

1. **Doesn't work with zoneless change detection.** Timer callbacks mutate plain fields, as described in §1.
2. Timers are never cleared on destroy, except autoplay. Pending `setTimeout`s run after the component is destroyed.
3. Uses `window` and the global `document` directly. `custom-img` ignores its injected `DOCUMENT`, and the lightbox reads `window.innerWidth`. This is fragile for SSR.
4. **It modifies the input:** it sorts the consumer's array in place and adds `index` to their objects.
5. `ngDoCheck` runs on every change-detection cycle and only notices length changes. An in-place item replacement is never picked up.
6. Two global keyup listeners per instance. With several sliders on a page, every one of them moves on an arrow key. Esc can emit `close` twice.
7. Calls `bypassSecurityTrustResourceUrl` on **any** consumer-provided URL, even plain images that don't need it. That's an XSS surface if item URLs come from users.
8. Pausing videos reaches into the whole document and sends a postMessage to every iframe on the page with origin `'*'`.
9. **Accessibility:** arrows are `<span>`s with no role, label or focus. The lightbox has no dialog semantics, no focus trap and doesn't restore focus. There are no live-region announcements and no `prefers-reduced-motion` support.
10. Swipe is touch-only, so trackpad and mouse drag don't work.
11. Pagination index uses the tile width without margins, so "N of M" drifts with large `space` values.
12. Only mp4 video and no webp/avif/svg detection. The "Invalid file format" branch can't be reached.
13. Height `%` is relative to the window, not the container, which is surprising.
14. Docs don't match the code (`slideOrderType` vs `orderType`), and `autoSlide` silently needs `infinite`.
15. Uses `margin-left` animation instead of `transform`, which forces a layout on every frame.

---

## 3. Target design for our package

### 3.1 Principles
- **Angular 22 native:** standalone components, `input()`/`output()`/`model()` signals, `computed`, `@if`/`@for` control flow, OnPush, **zoneless-safe** (also works with zone.js).
- **Zero runtime dependencies** besides `tslib`. No CDK requirement.
- **Drop-in compatibility layer:** same selector, same input/output names and payloads, same public methods, same CSS class names, and an `NgImageSliderModule` shim. Migrating should mean changing only the import path.
- **SSR/hydration-safe:** measure the DOM only in `afterNextRender` / `ResizeObserver`, and touch no globals on the server.

### 3.2 Structure

```
projects/<pkg>/src/lib/
  slider/            image-slider.component.ts|html|scss   (selector: ng-image-slider)
  lightbox/          slider-lightbox.component.ts|html     (native <dialog>, focus trap + Esc for free)
  media/             slider-media.component.ts             (selector: custom-img kept internally)
  core/
    media-detect.ts      pure fn: url → {kind: image|video|youtube|invalid, src, thumb}
    normalize-inputs.ts  input transforms (imageSize, autoSlide, animationSpeed, slideImage)
    track-engine.ts      pure finite/infinite position maths (unit-tested without DOM)
    ordering.ts          non-mutating sort
    swipe.ts             pointer-events gesture → 'next' | 'prev' | null
  compat/
    ng-image-slider.module.ts   NgModule re-exporting standalone component
    ng-image-slider.service.ts  deprecated facade over core fns (same 4 methods)
  models.ts            SliderItem, ImageSize, AutoSlideConfig, ArrowClickEvent …
public-api.ts
```

### 3.3 Key implementation decisions
| Area | Original | New |
|---|---|---|
| State | Fields + `setTimeout` | Signals; `computed` layout; `effect`/`DestroyRef` cleanup |
| Inputs | Setters with ad-hoc checks | `input(default, {transform})` with the same accepted shapes |
| Movement | `margin-left` + timeout | `transform: translate3d`; lock and unlock on `transitionend`, with a timeout fallback |
| Infinite | Rotate the consumer array | Render list = clones + items, kept internal and never mutating the input; snap on `transitionend` |
| Resize | `window:resize` | `ResizeObserver` on the container |
| Keyboard | `document:keyup` on every instance | Keys work only when the slider or lightbox has focus (`tabindex=0`). An opt-in `globalArrowKeys` input keeps the old behaviour. |
| Lightbox | Custom overlay + body overflow | `<dialog>.showModal()`: Esc, focus trap and backdrop built in. Restore focus on close. |
| Video pause | All page videos/iframes, `'*'` | Only the lightbox's own elements. postMessage to `https://www.youtube.com` (or `-nocookie`). |
| Sanitisation | Bypass for every URL | Plain binding for images and video. Build the YouTube embed URL from the validated 11-character ID before trusting it. |
| Gestures | Touch only | Pointer events (touch, pen, mouse drag), same thresholds |
| Autoplay | Needs `infinite` | Same by default for compatibility. Pauses on hover, on focus and when `document.hidden`. Respects reduced motion. |
| A11y | None | `<button>` arrows with `aria-label` (i18n inputs), `aria-roledescription="carousel"`, slide `aria-label="n of m"`, polite live region |
| Media | jpg/png/gif + mp4 + YouTube | Also webp/avif/svg, webm/ogg, `youtube-nocookie`, Shorts URLs. An extension point is left for Vimeo later. |

### 3.4 Planned additions (after parity)
- `model()` two-way `activeIndex`.
- Template slots (`<ng-template sliderSlide>`) for custom tile content.
- Thumbnails strip in the lightbox and dots pagination.
- CSS custom properties for theming (`--nis-arrow-color`, …), keeping the old classes.

---

## 4. Workspace and tooling

- Angular CLI 22 workspace: `ng new <ws> --no-create-application`, `ng g library <pkg>`, `ng g application demo` (with SSR enabled so hydration is tested continuously).
- Build with **ng-packagr** (partial compilation, so one build serves every compatible app version).
- **Peer deps:** `@angular/core` and `@angular/common` at `>=20.0.0 <23.0.0` (signal inputs and outputs are stable there). Widen the range each Angular major after CI passes, and never use a tilde.
- Unit tests: Vitest (the CLI default for new projects since v21) for `core/*` pure functions and component harness tests. Run them under both zoneless and zone.js setups.
- E2E and visual tests: Playwright on the demo. Cover swipe, drag, keyboard, infinite wrap, the lightbox, an SSR page load, and a hydration-mismatch check.
- CI on GitHub Actions: lint, test, build, an Angular version matrix (20 / 21 / 22) installing the packed tarball into a fresh app, and `npm publish --provenance`.
- Release with Changesets and semver. The README gets an Angular compatibility table.

---

## 5. Phased plan

| Phase | Deliverable | Done when |
|---|---|---|
| **0. Decisions** | Package name/scope, license notice, minimum Angular, compat strictness (§6) | Agreed |
| **1. Scaffold** | Workspace, library, demo app (SSR), CI skeleton, lint, Vitest | `ng build <pkg>` and an empty CI run pass |
| **2. Core (pure TS)** | `media-detect`, `normalize-inputs`, `track-engine` (finite and infinite), `ordering`, `swipe` | ≥95% unit coverage; behaviour matches §2.3, using the original's regex and thresholds as fixtures |
| **3. Slider component** | Signals, OnPush, transform track, ResizeObserver, arrows, pagination, autoplay, hover pause, swipe, keyboard | Demo matches the original visually in finite and infinite modes; zoneless test passes |
| **4. Media + lightbox** | `custom-img` replacement, `<dialog>` lightbox, scoped video pause, fallback image, lazy loading | YouTube, mp4 and base64 cases work; focus trap and restore work; Esc emits `lightboxClose` once |
| **5. Compat layer** | `NgImageSliderModule`, `NgImageSliderService` facade, identical outputs and payloads, CSS class parity (port the SCSS and icons with attribution) | The README examples from the original run unchanged after only an import-path swap |
| **6. Hardening** | A11y audit (axe), reduced motion, multiple sliders per page, RTL layout, runtime `images` changes (new array, push, replace), destroy mid-animation | Playwright and axe pass; no console errors; no timers left running after destroy |
| **7. Docs + release** | README with API table (fixing `orderType`), migration guide from `ng-image-slider`, StackBlitz demo, CHANGELOG, 1.0.0 publish | Package installs cleanly with no peer warnings on Angular 20, 21 and 22 |

---

## 6. Decisions needed from you

1. **Package name**, for example `@<your-scope>/ng-image-slider` or a new unscoped name. We can't reuse `ng-image-slider` because it's owned upstream.
2. **Clean-room rewrite or fork.** Recommendation: rewrite the logic, and port the SCSS and base64 icons with the original MIT copyright notice kept in `LICENSE` / `THIRD_PARTY_NOTICES`.
3. **Minimum Angular version:** 20 (recommended) or 22 only.
4. **Compatibility strictness:** keep document-wide arrow keys by default (exact old behaviour) or switch to focus-scoped keys (recommended, behind a flag).
