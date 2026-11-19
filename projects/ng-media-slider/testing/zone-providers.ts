// Runs the library tests with zone.js change detection instead of the zoneless default,
// to check the components work in apps that still use zone.js (`npm run test:zone`).
import 'zone.js';
import 'zone.js/testing';
import { provideZoneChangeDetection } from '@angular/core';

(globalThis as { __nmsTestMode?: string }).__nmsTestMode = 'zone';

export default [provideZoneChangeDetection()];
