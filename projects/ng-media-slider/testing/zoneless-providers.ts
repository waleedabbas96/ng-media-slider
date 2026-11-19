// Default test run: zoneless change detection, the default for new Angular apps.
// The unit-test builder loads zone.js on its own whenever the package is installed
// (it is, for `npm run test:zone`), so zoneless has to be requested explicitly here.
import { provideZonelessChangeDetection } from '@angular/core';

(globalThis as { __nmsTestMode?: string }).__nmsTestMode = 'zoneless';

export default [provideZonelessChangeDetection()];
