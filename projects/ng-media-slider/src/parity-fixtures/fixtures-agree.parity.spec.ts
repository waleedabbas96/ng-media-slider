// Checks the claim in plan_both_pkg.md §2 that the two original packages behave the same
// except for the listed differences. If a re-recording changes this, the plan needs updating.

import { v10, v16 } from './fixtures';

describe('ng-image-slider@10 vs ng-image-slider-v16 recordings', () => {
  const same = ['media', 'ordering', 'swipe', 'keyboard', 'lightbox', 'clicks', 'service'] as const;
  for (const area of same) {
    it(`${area} is identical`, () => expect(v16[area]).toEqual(v10[area]));
  }

  it('inputs are identical except fallbackImage, which v16 lacks (plan D1)', () => {
    const { fallbackImage: f10, ...rest10 } = v10.inputs;
    const { fallbackImage: f16, ...rest16 } = v16.inputs;
    expect(rest16).toEqual(rest10);
    expect(f10.supported).toBe(true);
    expect(f16.supported).toBe(false);
  });

  it('finite layout differs only by the v16 -2 × space offset (plan D5)', () => {
    v10.layout.forEach((l10, i) => {
      const l16 = v16.layout[i];
      const { leftPos: p10, prevDisable: d10, ...rest10 } = l10.output;
      const { leftPos: p16, prevDisable: d16, ...rest16 } = l16.output;
      expect(rest16).toEqual(rest10);
      const infinite = l10.scenario.inputs?.['infinite'] === true;
      expect(p16).toBe(infinite ? p10 : p10 - 2 * l10.output.space);
      // The offset leaves the track away from 0, so v16 enables "previous" on first load.
      expect(d16).toBe(infinite || l10.output.space === 0 ? d10 : false);
    });
  });
});
