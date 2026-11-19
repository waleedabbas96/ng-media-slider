# ng-media-slider

Responsive Angular image and video slider with a lightbox. It's a drop-in successor to
[`ng-image-slider`](https://www.npmjs.com/package/ng-image-slider) and
[`ng-image-slider-v16`](https://www.npmjs.com/package/ng-image-slider-v16) for Angular 20, 21 and 22,
working with zone.js or zoneless, and with SSR.

**Using the package?** See the [package README](projects/ng-media-slider/README.md) and the
[migration guide](projects/ng-media-slider/MIGRATION.md).

This repository is the Angular workspace that builds and tests it.

## Layout

| Path | What |
|---|---|
| `projects/ng-media-slider` | The library (standalone components, signals, OnPush, zoneless-safe) |
| `projects/demo` | Server-rendered demo app that uses the built library |
| `projects/compat` | NgModule + zone.js app holding the original packages' README samples, with only the import path changed |
| `e2e/` | Playwright + axe browser tests against the demo, plus the smoke test used by the version matrix |
| `tools/parity` | Records the original packages' behaviour into test fixtures (`vendor/` holds their MIT-licensed bundles) |
| `tools/matrix` | Builds fresh SSR apps on Angular 20, 21 and 22 (zone.js and zoneless) and smoke-tests each in a browser |
| `.github/workflows` | CI (lint, tests, builds, browser tests, version matrix) and the tag-triggered npm release |

## Commands

| Command | Does |
|---|---|
| `npm start` | Build the library, then serve the demo |
| `npm run build:lib` | Build the library into `dist/ng-media-slider` |
| `npm run build:demo` | Build the demo (needs `build:lib` first) |
| `npm run lint` | ESLint, including template accessibility rules |
| `npm run test:ci` | All unit tests: library (zoneless and zone.js), demo, and the README samples |
| `npm run test:parity` | Parity tests against recordings of the original packages |
| `npm run test:coverage` | Library tests with coverage (fails below 95%) |
| `npm run test:zone` | Library tests with zone.js change detection |
| `npm run test:compat` | The original README samples in `projects/compat` |
| `npm run e2e` | Browser tests against the server-rendered demo (needs `build:lib` and `build:demo` first) |
| `npm run matrix -- --tarball <pkg.tgz>` | The Angular version matrix against a packed build |
| `npm run parity:record` | Re-record the parity fixtures from `tools/parity/vendor` |

## How behaviour is kept compatible

The behaviour of both original packages was recorded by running their code
(`tools/parity/record.mjs`). The parity tests check the new implementation against
those recordings. Where the new package deliberately differs (bug fixes, accessibility,
zoneless support), the difference is listed and tested; see
[parity-fixtures/README.md](projects/ng-media-slider/src/parity-fixtures/README.md).

## License

MIT. Styles and icons derived from `ng-image-slider` (MIT, © 2018 sanjay verma);
see [THIRD_PARTY_NOTICES.md](projects/ng-media-slider/THIRD_PARTY_NOTICES.md).
