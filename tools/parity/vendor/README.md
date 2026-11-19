# Vendored original bundles

Unmodified compiled bundles of the two packages ng-media-slider replaces. They are used
only by `../record.mjs` to record parity fixtures, and are never shipped.

| Folder | Package | File |
|---|---|---|
| `v10/` | `ng-image-slider@10.0.0` | `fesm2022/ng-image-slider.mjs` |
| `v16/` | `ng-image-slider-v16@1.0.1` | `fesm2022/ng-image-slider-v16.mjs` |

Both are MIT-licensed, © 2018 sanjay verma; each folder contains its `LICENSE`.
The recorder writes a copy that also exports the internal media and lightbox
classes into `../.cache/` (gitignored); the files here stay as published.
