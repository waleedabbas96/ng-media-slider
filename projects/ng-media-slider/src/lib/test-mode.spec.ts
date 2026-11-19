// Guards against a test run silently using the wrong change detection mode
// (see testing/zoneless-providers.ts for why that can happen).
import { NgZone, ɵNoopNgZone as NoopNgZone } from '@angular/core';
import { TestBed } from '@angular/core/testing';

describe('test environment', () => {
  it('uses the change detection mode this run asked for', () => {
    const mode = (globalThis as { __nmsTestMode?: string }).__nmsTestMode;
    expect(mode === 'zone' || mode === 'zoneless').toBe(true);
    expect(TestBed.inject(NgZone) instanceof NoopNgZone).toBe(mode === 'zoneless');
  });
});
