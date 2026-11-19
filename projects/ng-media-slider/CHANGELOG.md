# Changelog

This project follows [Semantic Versioning](https://semver.org/).

## 1.0.0 (unreleased)

First release. A rebuild of `ng-image-slider` / `ng-image-slider-v16` for Angular 20, 21 and 22.

### Compatibility

- Same selector, inputs, outputs, public methods, public fields and CSS class names as both original packages.
- `NgImageSliderModule` and `NgImageSliderService` (deprecated) kept for NgModule apps.
- `slideOrderType` accepted as an alias of `orderType`, matching both original READMEs.
- Behaviour checked against recordings of the original packages (444 parity tests).
- Tested on Angular 20, 21 and 22, each with zone.js and zoneless, as server-rendered and hydrated apps in a real browser.

### Added

- Standalone component built on signals; works with and without zone.js, and with SSR and hydration.
- Lightbox as a native modal `<dialog>`, with focus kept inside and returned on close.
- Swipe with touch, pen and mouse drag.
- WebM and Ogg video, and YouTube Shorts links.
- `globalArrowKeys`, `altFallbackToTitle`, `ariaLabel`, `prevLabel`, `nextLabel` and `closeLabel` inputs.
- CSS custom properties for theming, including `--nms-slider-background`, `--nms-tile-background` and `--nms-image-fit` for a dark, uncropped gallery, and `--nms-arrow-icon-size`.
- Accessibility:
  - Labelled buttons and slide names.
  - Keyboard-operable tiles.
  - A screen-reader announcement that stays quiet during autoplay.
  - Autoplay pauses on keyboard focus and while the tab is hidden.
  - Respects the "reduced motion" setting.
  - Checked with axe.

### Changed (from the original packages)

See [MIGRATION.md](MIGRATION.md). In short:
- Arrow keys only move the focused slider (opt back in with `globalArrowKeys`).
- Arrows are `<button>` elements.
- The `images` array is never modified.

### Fixed (from the original packages)

- Escape emitted `lightboxClose` twice.
- The lightbox's `infinite` setting never wrapped around.
- The pagination index skipped with a large `space`.
- v16's off-by-margin track position.
- Right-to-left layout.
- Autoplay kept zone.js apps from becoming stable.
- Untrusted video URLs were bypassed through Angular's sanitizer.
- Pausing videos reached every video and iframe on the page.
