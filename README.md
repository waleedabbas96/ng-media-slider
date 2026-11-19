# ng-media-slider workspace

Angular workspace for **ng-media-slider**, a single successor to
`ng-image-slider` and `ng-image-slider-v16` that targets Angular 20, 21 and 22.

- Analysis and plan: [plan_both_pkg.md](plan_both_pkg.md) (and [PLAN.md](PLAN.md) for the full upstream spec)
- Recovered upstream sources used as the parity reference: [reference/](reference/)

## Layout

| Path | What |
|---|---|
| `projects/ng-media-slider` | The library (standalone, signals, OnPush, zoneless-safe) |
| `projects/demo` | Demo app with SSR, consuming the built library |
| `projects/compat` | NgModule + zone.js app holding the original README samples, with only the import path changed; proves existing apps can switch |
| `.github/workflows/ci.yml` | Lint, test, build, then install the packed tarball into fresh Angular 20 / 21 / 22 apps |

## Commands

| Command | Does |
|---|---|
| `npm start` | Build the library, then serve the demo |
| `npm run build:lib` | Build the library into `dist/ng-media-slider` |
| `npm run build:demo` | Build the demo (needs `build:lib` first) |
| `npm run test:ci` | Run all unit tests once (Vitest) |
| `npm run lint` | ESLint, including template accessibility rules |
| `npm run test:parity` | All parity tests against recordings of the original packages (component ones red until phase 4) |
| `npm run test:coverage` | Library tests with coverage (fails below 95%) |
| `npm run test:zone` | Library tests with zone.js change detection instead of zoneless |
| `npm run test:compat` | Runs the original README samples in `projects/compat` |
| `npm run e2e` | Browser tests (Playwright + axe) against the server-rendered demo; needs `build:lib` and `build:demo` first |
| `npm run matrix -- --tarball <pkg.tgz>` | Fresh SSR apps on Angular 20, 21, 22 × zone.js/zoneless, each built and smoke-tested in a browser |
| `npm run parity:record` | Re-record the parity fixtures from `tools/parity/vendor` |

## Status

Phases 1 (scaffold), 2 (parity fixtures), 3 (core logic in `projects/ng-media-slider/src/lib/core`),
4 (the working slider component), 5 (lightbox and media), 6 (compatibility layer) and
7 (Angular version matrix and hardening) of plan_both_pkg.md §6 are done.
Phase 8 (docs, migration guide, changelog, release workflow) is ready; publishing waits on the decisions in plan_both_pkg.md §8.
See [projects/ng-media-slider/src/parity-fixtures/README.md](projects/ng-media-slider/src/parity-fixtures/README.md)
for how the fixtures are recorded and where we intentionally differ from the originals.
