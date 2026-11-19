import { fromFixture, InputCases, v10 } from '../../parity-fixtures/fixtures';
import {
  normalizeAnimationSpeed,
  normalizeAutoSlide,
  normalizeDefaultActiveImage,
  normalizeDirection,
  normalizeFallbackImage,
  normalizeImageSize,
  normalizeOrderType,
  normalizeShowArrow,
  normalizeSlideImage,
} from './normalize-inputs';

type Out = Record<string, unknown>;

interface InputSpec {
  run: (value: unknown) => unknown;
  /** Maps the recorded component fields to our function's return value, applying deviations. */
  expected: (recorded: Out, input: unknown) => unknown;
}

const specs: Record<string, InputSpec> = {
  imageSize: {
    run: normalizeImageSize,
    expected: (o) => ({ width: o['width'], height: o['height'], space: o['space'] }),
  },
  animationSpeed: {
    run: normalizeAnimationSpeed,
    expected: (o) => o['speed'],
  },
  slideImage: {
    run: normalizeSlideImage,
    // DEV-05: values below 1 become 1 (the originals accepted -1 and slid backwards).
    expected: (o) => Math.max(1, o['slideBy'] as number),
  },
  autoSlide: {
    run: normalizeAutoSlide,
    expected: (o) => {
      const ms = o['intervalMs'];
      // DEV-04: negative or invalid intervals mean "off" (the originals produced -1000 ms or NaN).
      const intervalMs = typeof ms === 'number' && ms > 0 ? ms : 0;
      return { intervalMs, stopOnHover: o['stopOnHover'] };
    },
  },
  showArrow: {
    run: normalizeShowArrow,
    expected: (o) => o['showArrow'],
  },
  orderType: {
    run: normalizeOrderType,
    // DEV-06: anything other than ASC/DESC becomes ASC. The originals kept e.g. 'RANDOM',
    // which their sort treated as ASC, so the visible result is the same.
    expected: (o) => (o['orderType'] === 'DESC' ? 'DESC' : 'ASC'),
  },
  defaultActiveImage: {
    run: normalizeDefaultActiveImage,
    expected: (o) => o['activeIndex'],
  },
  direction: {
    run: normalizeDirection,
    expected: (o) => o['direction'],
  },
  fallbackImage: {
    run: normalizeFallbackImage,
    expected: (o) => ({ image: o['image'], thumbImage: o['thumbImage'] }),
  },
};

describe('input normalisation (parity with ng-image-slider@10 setters)', () => {
  for (const [name, spec] of Object.entries(specs)) {
    const recorded: InputCases = v10.inputs[name];
    describe(name, () => {
      it('is recorded', () => expect(recorded.supported).toBe(true));
      for (const c of recorded.cases ?? []) {
        const input = fromFixture(c.input);
        it(`${JSON.stringify(input) ?? 'undefined'}`, () => {
          expect(spec.run(input)).toEqual(spec.expected(c.output, input));
        });
      }
    });
  }
});
