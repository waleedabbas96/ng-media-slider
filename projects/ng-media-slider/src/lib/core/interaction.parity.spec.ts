import { v10 } from '../../parity-fixtures/fixtures';
import { lightboxKeyAction, sliderKeyAction } from './keyboard';
import { lightboxArrowState, lightboxStep } from './lightbox-state';
import { classifySwipe } from './swipe';

describe('classifySwipe (parity with swipe()/swipeLightboxImg())', () => {
  const start = { x: 500, y: 300, t: 0 };
  for (const [where, cases] of Object.entries(v10.swipe)) {
    for (const c of cases) {
      const { dx, dy, dt } = c.input;
      it(`${where}: dx=${dx} dy=${dy} dt=${dt}ms → ${c.output}`, () => {
        expect(classifySwipe(start, { x: 500 + dx, y: 300 + dy, t: dt })).toBe(c.output);
      });
    }
  }
});

describe('keyboard (parity with handleKeyboardEvent())', () => {
  for (const c of v10.keyboard.slider) {
    const { key, arrowKeyMove, lightboxOpen } = c.input;
    it(`slider: ${key} arrowKeyMove=${arrowKeyMove} lightboxOpen=${lightboxOpen}`, () => {
      expect(sliderKeyAction(key, { arrowKeyMove, lightboxOpen })).toBe(c.output[0] ?? null);
    });
  }
  for (const c of v10.keyboard.lightbox) {
    const { key, arrowKeyMove } = c.input;
    // DEV-11: Escape always closes the lightbox. The originals ignored it when arrowKeyMove was false.
    const expected = key === 'Escape' ? 'close' : (c.output[0] ?? null);
    it(`lightbox: ${key} arrowKeyMove=${arrowKeyMove}`, () => {
      expect(lightboxKeyAction(key, { arrowKeyMove })).toBe(expected);
    });
  }
});

describe('lightbox navigation (parity with prevImageLightbox()/nextImageLightbox())', () => {
  for (const c of v10.lightbox) {
    const { name, images, start, inputs, actions } = c.scenario;
    const infinite = inputs?.['infinite'] === true;
    const total = name === 'video-title' ? 2 : images;

    it(name, () => {
      let index = start;
      expect(lightboxArrowState(index, total, infinite)).toEqual({
        prevDisable: c.steps[0].settled.prevDisable,
        nextDisable: c.steps[0].settled.nextDisable,
      });

      actions.forEach((direction, i) => {
        const step = lightboxStep(index, total, direction, infinite);
        index = step.index;
        const recorded = c.steps[i + 1];

        if (infinite) {
          // DEV-12: with `infinite`, the lightbox wraps around. The originals enabled both
          // arrows but never moved past the first/last image.
          return;
        }
        expect({ index, emit: step.emit, arrows: lightboxArrowState(index, total, infinite) }).toEqual({
          index: recorded.settled.index,
          emit: recorded.emitted?.[0] ?? null,
          arrows: { prevDisable: recorded.settled.prevDisable, nextDisable: recorded.settled.nextDisable },
        });
      });
    });
  }

  it('DEV-12: infinite lightbox wraps in both directions', () => {
    expect(lightboxStep(2, 3, 'next', true)).toEqual({ index: 0, emit: 'lightbox next' });
    expect(lightboxStep(0, 3, 'prev', true)).toEqual({ index: 2, emit: 'lightbox previous' });
    expect(lightboxArrowState(0, 3, true)).toEqual({ prevDisable: false, nextDisable: false });
  });

  it('DEV-12: a single image never moves, even with infinite', () => {
    expect(lightboxStep(0, 1, 'next', true)).toEqual({ index: 0, emit: null });
    expect(lightboxArrowState(0, 1, true)).toEqual({ prevDisable: true, nextDisable: true });
  });
});
