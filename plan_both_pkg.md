# Plan: one new package that covers `ng-image-slider` + `ng-image-slider-v16`, for Angular 20 – 22+

This plan builds on [PLAN.md](PLAN.md), which describes `ng-image-slider@10.0.0` in full: its API, behaviour and defects. This file adds `ng-image-slider-v16`, compares the two, and gives the plan for one package that covers everything both of them do.

Both packages' original TypeScript, HTML and CSS came out of their npm source maps. You can read them here:
- [`reference/ng-image-slider-10.0.0/`](reference/ng-image-slider-10.0.0/)
- [`reference/ng-image-slider-v16-1.0.1/`](reference/ng-image-slider-v16-1.0.1/)

---

## 1. What `ng-image-slider-v16` actually is

| Fact | Evidence |
|---|---|
| A **republish by a different maintainer** (`argon.js`), not by the upstream author | npm `maintainers`; `author` and `repository` still point to sanjayV/ng-image-slider |
| Its source is **identical to upstream `ng-image-slider@7.0.1`** (Aug 2023), recompiled with Angular **16.2.5** | Recursive diff of the recovered sources: 0 differences (only the entry file name differs) |
| Peer dependencies: `@angular/core` / `common` **`^16.2.2`** | package.json. Installs on Angular 16.x only; npm rejects 17+. |
| The README still says **"Compatible with Angular Version: 14"** and `npm install ng-image-slider` | Copied unchanged from upstream. That's where the "Angular 14" label you saw comes from. |
| `latest` = 1.0.1. Versions 7.0.2–7.0.5 are broken publishes: the whole workspace with a nested `dist/` folder, Angular listed as regular dependencies, and peers of `^15.0.4` | All 6 versions were published on 2023-09-18 within about one hour |
| No new features compared with upstream | Same file set, same component and input names |

**So it isn't a separate product.** It's an older copy of the same library. Upstream history for context:

| Upstream version | Angular peer | Notes |
|---|---|---|
| 7.0.1 (2023-08) | `^15.0.4` | ← **v16 package = this source** |
| 8.0.0 (2024-11) | `~16.2.12` | `<a>` arrows → `<span>`, alt/title binding changed |
| 9.0.0 (2024-11) | `~17.3.12` | |
| 10.0.0 (2024-11) | `~18.2.11` | adds `fallbackImage` (+ `isImageExist`) |

Neither package installs on Angular 19 or later. Both depend on zone.js (all state changes run inside `setTimeout`), so neither works correctly with zoneless change detection, which is the default in new apps since Angular 21. See [PLAN.md §1](PLAN.md).

---

## 2. Feature and behaviour differences (v16 = upstream 7.0.1 vs upstream 10.0.0)

Everything not listed here is identical. That includes all other inputs and outputs, infinite mode, autoplay, swipe, keyboard handling, the lightbox, YouTube/mp4/base64 support, ordering and pagination.

| # | Area | `ng-image-slider-v16` | `ng-image-slider@10` | Decision for the new package |
|---|---|---|---|---|
| D1 | `fallbackImage` input `{image, thumbImage}` + `<img (error)>` handler + `isImageExist()` service method | ❌ | ✅ | **Include** |
| D2 | `alt` / `title` when one is missing | Fall back to each other: `alt ‖ title`, `title ‖ alt` | No fallback | **Include the v16 behaviour by default.** It's better for accessibility. An `altFallbackToTitle` option (default `true`) can turn it off. |
| D3 | How `alt` / `title` are bound on `<img>` | Property binding, so the attribute is always present (can be `alt=""`) | `attr.` binding, so the attribute is removed when empty | Always render `alt` (empty = decorative, valid HTML). Render `title` only when it has a value. |
| D4 | Arrow element | `<a class="prev icons prev-icon">` | `<span …>` | Use `<button type="button">` with the **same classes**. Consumer CSS like `.ng-image-slider .prev` keeps working. Document that `a.prev` and `span.prev` selectors will break. |
| D5 | Track position on load and after a resize (finite mode) | `-(step × visibleIndex) - 2·space` | `-(step × visibleIndex)` | Use the **10.0 formula**. The v16 offset is an off-by-margin bug. The phase 2 recordings show it applies **on first load too**: the track starts `2·space` px to the left and "previous" is enabled at the start. |
| D6 | Lightbox spinner when it opens | `showLoading = true` → spinner shows for 500 ms | `false` → spinner never shows | Show the spinner **only while the current media is actually loading**, using the `load` event. |
| D7 | Lightbox arrow re-render | Relies on zone.js | Calls `cdRef.detectChanges()` explicitly | Not relevant. Signals handle it. |
| D8 | Slider tile background | No loading image | Animated loading GIF (base64) on `.img-div` until the image covers it | Include it as a CSS custom property `--nis-tile-placeholder`, so it can be turned off |
| D9 | CSS | Unprefixed transitions, `rgba()` captions | Adds `-webkit-`/`-moz-`/`-o-` prefixes, hex colours | Drop the prefixes (every target browser supports `transition`). Keep the visual values. |
| D10 | Package entry / import path | `ng-image-slider-v16` | `ng-image-slider` | The new package works with both apps. Moving over only means changing the import path. |

**Feature list for the new package** = everything in 10.0.0 plus the v16 alt/title fallback (D2). D5 is a bug and isn't carried over.

---

## 3. Shared public API to keep (from both packages)

Same selector, inputs, outputs, methods and CSS classes as listed in [PLAN.md §2.1](PLAN.md). Summary:

- **Selector:** `<ng-image-slider>`
- **Inputs:**
  - `images`, `imageSize`, `infinite`, `imagePopup`, `animationSpeed`, `slideImage`, `autoSlide`, `showArrow`
  - `arrowKeyMove`, `videoAutoPlay`, `showVideoControls`, `direction`, `orderType` (also accept `slideOrderType` as an alias, because that's the name both READMEs use)
  - `paginationShow`, `manageImageRatio`, `defaultActiveImage`, `lazyLoading`, `fallbackImage`
- **Outputs:** `imageClick(number)`, `arrowClick({action, prevDisable?, nextDisable?})`, `lightboxArrowClick('lightbox next'|'lightbox previous')`, `lightboxClose()`
- **Methods** (called through `@ViewChild`): `next()`, `prev()`, `close()`, `showLightbox()`, `imageOnClick(i)`
- **Exports:** `NgImageSliderComponent`, `NgImageSliderModule` (compatibility NgModule), `NgImageSliderService` (deprecated helper class with the same 4 methods)
- **Item shape:** `{ image?, thumbImage?, video?, posterImage?, title?, alt?, order? }`

---

## 4. Compatibility target: "all new Angular versions"

| Goal | How |
|---|---|
| Install without peer warnings on **Angular 20, 21 and 22** | `peerDependencies: { "@angular/core": ">=20.0.0 <23.0.0", "@angular/common": ">=20.0.0 <23.0.0" }`. Never use `~`. Widen the range after CI passes on each new major. |
| Keep working on future majors without a rebuild | Build with **ng-packagr partial compilation**, the format Angular links at app build time. Use only stable public APIs: `input`, `output`, `model`, `computed`, `effect`, `afterNextRender`, `DestroyRef`. |
| Work in **zoneless and zone.js** apps | Keep all state in signals, use OnPush, and keep timers out of rendering. CI runs the test suite in both modes. |
| **SSR / hydration** | No `window`/`document` globals. Measure only in `afterNextRender` and with a `ResizeObserver`. The demo app runs with SSR in CI. |
| Older apps (14–19) | Out of scope. They can keep using the existing packages. If needed later, a separate `legacy` release line can cover them; that's decision Q3. |
| CI matrix | Pack the library → install the tarball into fresh `ng new` apps on 20, 21 and 22, each zoneless and with zone.js → build, SSR build, and Playwright smoke tests |

---

## 5. Architecture (summary; details in [PLAN.md §3](PLAN.md))

```
projects/<pkg>/src/lib/
  slider/    ImageSliderComponent (standalone, selector ng-image-slider)
  lightbox/  SliderLightboxComponent (native <dialog>)
  media/     SliderMediaComponent (image | mp4/webm | YouTube | invalid)
  core/      media-detect.ts · normalize-inputs.ts · track-engine.ts · ordering.ts · swipe.ts · alt-text.ts (D2)
  compat/    NgImageSliderModule · NgImageSliderService · slideOrderType alias
  models.ts  SliderItem, ImageSize, AutoSlideConfig, FallbackImage, ArrowClickEvent
```

The defects found in both packages are the same, because they share one codebase. The fixes are in [PLAN.md §2.4 / §3.3](PLAN.md):
- Inputs are no longer modified.
- Timers are cleared on destroy.
- Keyboard handling is scoped to the focused slider.
- Videos are paused only inside the lightbox, never page-wide.
- No blanket `bypassSecurityTrust`.
- `<dialog>` gives a focus trap.
- Pointer events add mouse drag.
- Tracks move with `transform` instead of `margin-left`.
- `prefers-reduced-motion` is respected.

---

## 6. Phased plan

| Phase | Work | Done when |
|---|---|---|
| **0. Decisions** | Answer §8 | Agreed |
| **1. Scaffold** | Angular 22 workspace, library, SSR demo app, Vitest, ESLint, GitHub Actions skeleton | `ng build <pkg>` passes in CI |
| **2. Parity fixtures** ✅ | Turn the behaviour of both reference sources into test cases: the media-detection table, the input normalisation table, finite/infinite position sequences, swipe thresholds, ordering, output payloads, and the D1–D10 decisions | Fixture suite written; all tests fail (red). **Done:** fixtures are recorded by running the original packages (`npm run parity:record`); 412 tests, red until phase 3; deviations listed in `projects/ng-media-slider/src/parity-fixtures/README.md` |
| **3. Core (pure TS)** ✅ | `core/*` modules, including alt/title fallback and the 10.0 resize formula | Fixtures pass; ≥95% coverage. **Done:** 409/412 parity tests pass (the 3 left are component tests for phases 4–5); 100% coverage, 95% enforced by `npm run test:coverage` |
| **4. Slider** ✅ | Signals, OnPush, transform track, ResizeObserver, arrows as `<button>`, pagination, autoplay and hover pause, pointer swipe, scoped keys | Visual parity with both reference demos; zoneless + zone.js tests pass. **Done:** the component replays the v10 finite/infinite recordings through the DOM; 486 tests pass with and without zone.js; slider styles and icons ported; checked in the browser and in an Angular 20 app. Lightbox, `close()` and `showLightbox()` are phase 5. |
| **5. Media + lightbox** ✅ | `<dialog>` lightbox, scoped video pause, fallback image (D1), spinner driven by real loading (D6), lazy loading | YouTube / mp4 / base64 / broken-image fallback cases pass; Esc emits once; focus is restored. **Done:** all 412 parity tests pass; 516 tests pass zoneless and with zone.js (a guard test now checks the mode); native modal, Escape-once and focus return checked in a real browser. YouTube playback itself not verified (the preview browser showed a blank player). |
| **6. Compat layer** ✅ | `NgImageSliderModule`, service facade, `slideOrderType` alias, legacy CSS classes, ported SCSS and icons with MIT attribution | The README samples from **both** packages run unchanged after only an import swap. **Done:** `projects/compat` is an NgModule + zone.js app holding the README samples with only the import path changed (plus the `standalone: false` that `ng update` adds); it builds with strict templates and its 5 tests pass. Service facade parity-tested; legacy read-only fields (`sliderPrevDisable`, …) added; all 36 original class names checked. Found and fixed: autoplay kept zone.js apps from ever becoming stable. |
| **7. Version matrix + hardening** ✅ | CI on Angular 20/21/22 × zoneless/zone.js × CSR/SSR; axe audit; multiple sliders per page; RTL; runtime `images` changes; destroy mid-animation | All matrix cells pass with no console errors. **Done:** `tools/matrix/run.mjs` builds a fresh SSR app per cell and runs a browser smoke test (server HTML, hydration, slide, lightbox, no console errors, correct zone mode); all 6 cells pass locally (20.3.35, 21.2.26, 22.2.6). `e2e/` adds axe (0 violations), RTL, multi-slider, focus and reduced-motion checks. Found and fixed: RTL pages slid into empty space; duplicate landmarks; captions read twice. |
| **8. Docs + release** 🟡 | README (correct API table and compatibility table), migration guides "from ng-image-slider" and "from ng-image-slider-v16", StackBlitz, CHANGELOG, `npm publish --provenance` 1.0.0 | Clean install on 20/21/22; demo published. **Ready, not published:** README with API, compatibility and theming tables; MIGRATION.md (both packages); CHANGELOG; version 1.0.0; tag-triggered `release.yml`. Waiting on: final package name, a GitHub repository (+ `repository` field), npm publishing set up by the owner, and a StackBlitz/hosted demo (needs the package on npm). |

### Migration guide contents (phase 8)
1. `npm uninstall ng-image-slider ng-image-slider-v16 && npm install <new-pkg>`
2. Replace the import path. `NgImageSliderModule` still works. Standalone apps can import `NgImageSliderComponent` directly.
3. CSS: if you wrote `a.prev` / `span.next`, change it to `.prev` / `.next`.
4. Arrow keys now only move the focused slider. Set `[globalArrowKeys]="true"` to get the old page-wide behaviour.
5. Your `images` array is no longer sorted in place, and no `index` field is added to your objects.

---

## 7. Risks

| Risk | Mitigation |
|---|---|
| Consumers depend on the exact DOM (`span` / `a` arrows, `margin-left` inline style) | Keep the class names; document the changes; the compat test renders both READMEs' samples |
| Visual differences from moving to `transform` | Playwright screenshot comparison against the reference packages, run in an Angular 16/18 app |
| A future Angular major removes an API we use | Use only stable public APIs; CI canary job against Angular `next` |
| License | Both packages are MIT, © 2018 sanjay verma. Keep the notice in `THIRD_PARTY_NOTICES` for the ported SCSS and icons. |

---

## 8. Decisions needed

1. **New package name.** ✅ Decided: **`ng-media-slider`** (unscoped; free on npm as of 2026-11-18).
2. **Default for alt/title fallback (D2):** on (recommended) or off.
3. **Minimum Angular version:** 20 (recommended), or also ship a legacy line for 14–19.
4. **Arrow-key default:** focus-scoped (recommended) or page-wide like both old packages.
