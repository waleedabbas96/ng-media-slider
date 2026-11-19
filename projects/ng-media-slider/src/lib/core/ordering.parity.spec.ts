import { v10 } from '../../parity-fixtures/fixtures';
import { orderItems } from './ordering';

describe('orderItems (parity with NgImageSliderService.orderArray)', () => {
  for (const c of v10.ordering.cases) {
    it(`${c.name} ${c.type}`, () => {
      const input = structuredClone(c.input);
      const result = orderItems(input, c.type);
      expect(result.map((i) => i.id)).toEqual(c.output);
    });

    // DEV-07: the originals sorted the consumer's array in place.
    it(`${c.name} ${c.type}: does not modify the input`, () => {
      const input = structuredClone(c.input);
      const snapshot = structuredClone(input);
      const result = orderItems(input, c.type);
      expect(result).not.toBe(input);
      expect(input).toEqual(snapshot);
    });
  }

  it('confirms the originals did modify the input (DEV-07 is a real change)', () => {
    expect(v10.ordering.cases.every((c) => c.mutatesInput)).toBe(true);
    expect(v10.ordering.sliderMutatesConsumerImages).toBe(true);
  });
});
